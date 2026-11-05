import { randomUUIDv7 } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { isEventScoped, READINESS_LABELS } from '@ticketpulse/contracts';
import type {
  EventAction,
  EventArtworkInput,
  EventInput,
  EventList,
  EventReadinessCheck,
  EventView,
  ListEventsQuery,
  PublicEventCard,
} from '@ticketpulse/contracts';
import type { Prisma } from '@ticketpulse/db';

import { AuditLog } from '../../../core/audit/audit-log.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { everyWord, pageWindow, toPage } from '../../../core/http/pagination.js';
import { LivePublisher } from '../../../core/live/live.publisher.js';
import { writeOutboxEvent } from '../../../core/outbox/outbox.js';
import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '../../../core/tenancy/tenant-prisma.service.js';
import { MediaService } from '../../media/index.js';
import { assignEventCreator, writeTeamNotice } from '../../organizations/index.js';
import {
  EventEditConflictError,
  EventNotEditableError,
  EventNotFoundError,
} from '../domain/event-errors.js';
import { AUDIT_ACTION_OF, EDITABLE_STATUSES, nextStatus } from '../domain/event-lifecycle.js';

const WITH_OCCURRENCES = {
  occurrences: { orderBy: { startsAt: 'asc' }, take: 1 },
} as const;

const SEARCHED_FIELDS = ['name', 'venueName', 'city'] as const;

type EventRow = Omit<
  EventView,
  | 'startsAt'
  | 'endsAt'
  | 'coverImageUrl'
  | 'logoImageUrl'
  | 'publishAt'
  | 'publishFailedAt'
  | 'takedown'
> & {
  takenDownAt: Date | null;
  takedownReason: string | null;
  publishAt: Date | null;
  publishFailedAt: Date | null;
  coverImageId: string | null;
  logoImageId: string | null;
  occurrences: { startsAt: Date; endsAt: Date }[];
};

function toView({ occurrences, ...row }: EventRow, media: MediaService): EventView {
  const [occurrence] = occurrences;

  // Every event is created with an occurrence, so this means the data is broken.
  if (!occurrence) {
    throw new Error(`Event ${row.id} has no occurrence`);
  }

  const { id, name, slug, status, eventType, summary, description } = row;
  const { venueName, venueAddress, city, timezone, feeMode, version } = row;
  const { minimumAge, refundPolicy, refundPolicyDetails, discovery } = row;

  return {
    id,
    name,
    slug,
    status,
    eventType,
    summary,
    description,
    venueName,
    venueAddress,
    city,
    timezone,
    minimumAge,
    refundPolicy,
    refundPolicyDetails,
    feeMode,
    version,
    publishAt: row.publishAt?.toISOString() ?? null,
    publishFailedAt: row.publishFailedAt?.toISOString() ?? null,
    coverImageUrl: media.publicUrl(row.coverImageId),
    logoImageUrl: media.publicUrl(row.logoImageId),
    startsAt: occurrence.startsAt.toISOString(),
    endsAt: occurrence.endsAt.toISOString(),
    discovery,
    takedown: row.takenDownAt
      ? { at: row.takenDownAt.toISOString(), reason: row.takedownReason ?? '' }
      : null,
  };
}

/**
 * What buyers can reach: not taken down by TicketPulse, from an organisation that isn't
 * suspended. Doc 14, decision 272.
 */
const REACHABLE = {
  takenDownAt: null,
  organization: { suspendedAt: null },
} satisfies Prisma.EventWhereInput;

export type EventCopy = { name: string; slug: string; startsAt: Date; endsAt: Date };

function detailsOf({ startsAt: _startsAt, endsAt: _endsAt, ...details }: EventInput) {
  return details;
}

type SetCopiedArtworkArgs = { coverImageId: string | null; logoImageId: string | null };

@Injectable()
export class EventsRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly database: PrismaService,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly media: MediaService,
    private readonly live: LivePublisher,
  ) {}

  async create(input: EventInput, slug: string): Promise<EventView> {
    const id = this.newEventId();
    const row = await this.prisma.client.$transaction(async (transaction) => {
      const created = await transaction.event.create({
        data: {
          ...detailsOf(input),
          id,
          organizationId: this.tenant.organizationId,
          slug,
          occurrences: {
            create: { startsAt: new Date(input.startsAt), endsAt: new Date(input.endsAt) },
          },
        },
        include: WITH_OCCURRENCES,
      });

      await this.assignCreator(transaction, id);

      return created;
    });

    return toView(row, this.media);
  }

  /**
   * Made here rather than by the database, so an event manager's scope can include the event before
   * it's written, which the tenant client checks.
   */
  private newEventId(): string {
    const id = randomUUIDv7();

    this.tenant.widenEventScope(id);

    return id;
  }

  /** Event managers manage what they create, so they never make an event they can't see. */
  private async assignCreator(transaction: TenantTransaction, eventId: string): Promise<void> {
    const { role, userId } = this.tenant.member;

    if (isEventScoped(role)) {
      await assignEventCreator(transaction, {
        organizationId: this.tenant.organizationId,
        eventId,
        userId,
        assignedByName: this.audit.actorName,
      });
    }
  }

  /** Reads through occurrences, because that's where the start date a list sorts by lives. */
  async list(query: ListEventsQuery): Promise<EventList> {
    const { q, status, sort, dir } = query;
    const event = {
      status: status ?? { not: 'ARCHIVED' as const },
      AND: everyWord(q, SEARCHED_FIELDS),
    };
    const [rows, total] = await Promise.all([
      this.prisma.client.occurrence.findMany({
        where: { event },
        orderBy: [
          sort === 'startsAt' ? { startsAt: dir } : { event: { [sort]: dir } },
          { id: dir },
        ],
        include: { event: true },
        ...pageWindow(query),
      }),
      this.prisma.client.occurrence.count({ where: { event } }),
    ]);

    return toPage(
      rows.map(({ event: row, ...occurrence }) =>
        toView({ ...row, occurrences: [occurrence] }, this.media),
      ),
      total,
      query,
    );
  }

  async listPublished(limit: number): Promise<EventView[]> {
    const rows = await this.prisma.client.event.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { id: 'desc' },
      take: limit,
      include: WITH_OCCURRENCES,
    });

    return rows.map((row) => toView(row, this.media));
  }

  /** Public, so it spans organisers, and asks for nothing a card doesn't show. */
  async listUpcomingPublic(now: Date, limit: number): Promise<PublicEventCard[]> {
    const rows = await this.database.occurrence.findMany({
      // Only events TicketPulse has reviewed are listed. Their links work before that.
      where: {
        endsAt: { gt: now },
        event: { status: 'PUBLISHED', discovery: 'APPROVED', ...REACHABLE },
      },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      take: limit,
      include: { event: { include: { organization: { select: { name: true } } } } },
    });

    return rows.map(({ startsAt, event }) => ({
      id: event.id,
      name: event.name,
      slug: event.slug,
      summary: event.summary,
      venueName: event.venueName,
      city: event.city,
      timezone: event.timezone,
      coverImageUrl: this.media.publicUrlIn(event.organizationId, event.coverImageId),
      organiserName: event.organization.name,
      startsAt: startsAt.toISOString(),
    }));
  }

  async organiserName(id: string): Promise<string> {
    const { organization } = await this.database.event.findUniqueOrThrow({
      where: { id },
      select: { organization: { select: { name: true } } },
    });

    return organization.name;
  }

  /** Slugs are unique across the platform, so this is how a buyer's request finds its tenant. */
  findPublicBySlug(slug: string) {
    return this.database.event.findFirst({
      where: { slug, status: { in: ['PUBLISHED', 'CANCELLED'] }, ...REACHABLE },
      select: { id: true, organizationId: true, organization: { select: { name: true } } },
    });
  }

  async find(id: string): Promise<EventView | null> {
    const row = await this.prisma.client.event.findUnique({
      where: { id },
      include: WITH_OCCURRENCES,
    });

    return row && toView(row, this.media);
  }

  /** Scoped like `find`, so another organisation's address answers as missing. */
  async findBySlug(slug: string): Promise<EventView | null> {
    const row = await this.prisma.client.event.findUnique({
      where: { slug },
      include: WITH_OCCURRENCES,
    });

    return row && toView(row, this.media);
  }

  /** The version check and the write are one statement, so parallel edits can't both win. */
  update(id: string, version: number, input: EventInput): Promise<EventView> {
    return this.prisma.client.$transaction(async (transaction) => {
      const before = await transaction.event.findUnique({
        where: { id },
        select: { feeMode: true },
      });
      const { count } = await transaction.event.updateMany({
        where: { id, version, status: { in: [...EDITABLE_STATUSES] } },
        data: { ...detailsOf(input), version: { increment: 1 } },
      });

      if (count === 0) {
        const event = await transaction.event.findUnique({
          where: { id },
          select: { status: true },
        });

        if (!event) {
          throw new EventNotFoundError();
        }

        throw EDITABLE_STATUSES.includes(event.status)
          ? new EventEditConflictError()
          : new EventNotEditableError();
      }

      if (before && input.feeMode && input.feeMode !== before.feeMode) {
        await this.audit.record(transaction, {
          organizationId: this.tenant.organizationId,
          action: 'EVENT_FEE_MODE_CHANGED',
          targetId: id,
          targetLabel: input.name,
          before: { feeMode: before.feeMode },
          after: { feeMode: input.feeMode },
        });
      }

      // Events have one occurrence until multi-day scheduling arrives in Phase 2.
      await transaction.occurrence.updateMany({
        where: { eventId: id },
        data: { startsAt: new Date(input.startsAt), endsAt: new Date(input.endsAt) },
      });

      return toView(
        await transaction.event.findUniqueOrThrow({ where: { id }, include: WITH_OCCURRENCES }),
        this.media,
      );
    });
  }

  /**
   * Also checks the version, so an action can't land on an event someone has just changed. The
   * outbox isn't tenant-owned, so the tenant client refuses it, and this scopes every query itself.
   */
  async transition(id: string, version: number, action: EventAction): Promise<EventView> {
    const { organizationId } = this.tenant;

    const view = await this.database.$transaction(async (transaction) => {
      const status = nextStatus(action);
      const before = await transaction.event.findFirst({
        where: { id, organizationId },
        select: { status: true, name: true },
      });
      const { count } = await transaction.event.updateMany({
        where: { id, organizationId, version },
        // Any action settles a pending schedule, so nothing can publish after it.
        data: { status, publishAt: null, publishFailedAt: null, version: { increment: 1 } },
      });

      if (count === 0 || !before) {
        throw new EventEditConflictError();
      }

      await writeOutboxEvent(transaction, `event.${status.toLowerCase()}`, {
        eventId: id,
        organizationId,
      });
      await this.audit.record(transaction, {
        organizationId,
        action: AUDIT_ACTION_OF[action],
        targetId: id,
        targetLabel: before.name,
        before: { status: before.status },
        after: { status },
      });

      return toView(
        await transaction.event.findFirstOrThrow({
          where: { id, organizationId },
          include: WITH_OCCURRENCES,
        }),
        this.media,
      );
    });

    this.live.publish(organizationId, { topic: 'events', eventId: id });

    return view;
  }

  /** Null clears it. Dealing with a failed attempt happens here too, so the alert goes away. */
  setPublishSchedule(id: string, version: number, publishAt: Date | null): Promise<EventView> {
    const { organizationId } = this.tenant;

    return this.database.$transaction(async (transaction) => {
      const before = await transaction.event.findFirst({
        where: { id, organizationId },
        select: { name: true, publishAt: true },
      });
      const { count } = await transaction.event.updateMany({
        where: { id, organizationId, version, status: 'DRAFT' },
        data: { publishAt, publishFailedAt: null, version: { increment: 1 } },
      });

      if (count === 0 || !before) {
        throw new EventEditConflictError();
      }

      if (publishAt || before.publishAt) {
        await this.audit.record(transaction, {
          organizationId,
          action: publishAt ? 'EVENT_PUBLISH_SCHEDULED' : 'EVENT_PUBLISH_UNSCHEDULED',
          targetId: id,
          targetLabel: before.name,
          ...(before.publishAt && { before: { publishAt: before.publishAt.toISOString() } }),
          ...(publishAt && { after: { publishAt: publishAt.toISOString() } }),
        });
      }

      return toView(
        await transaction.event.findFirstOrThrow({
          where: { id, organizationId },
          include: WITH_OCCURRENCES,
        }),
        this.media,
      );
    });
  }

  /** Every organisation's, for the job, so this is the one read not scoped to a tenant. */
  listDuePublishes(now: Date, limit: number) {
    return this.database.event.findMany({
      where: { status: 'DRAFT', publishAt: { lte: now } },
      orderBy: { publishAt: 'asc' },
      take: limit,
      select: { id: true, organizationId: true, version: true },
    });
  }

  /** Every organisation's live events starting in the window, for reminders. Not tenant-scoped. */
  listStartingBetween(from: Date, to: Date, limit: number) {
    return this.database.event.findMany({
      where: { status: 'PUBLISHED', occurrences: { some: { startsAt: { gte: from, lt: to } } } },
      orderBy: { id: 'asc' },
      take: limit,
      select: { id: true, organizationId: true },
    });
  }

  /** Clears the time, so the job stops trying and the organiser decides what happens next. */
  /** The team is emailed in the same transaction, so a failure nobody sees can't happen. */
  async markPublishFailed(
    id: string,
    version: number,
    now: Date,
    missing: readonly EventReadinessCheck[],
  ) {
    const { organizationId } = this.tenant;

    await this.database.$transaction(async (transaction) => {
      const before = await transaction.event.findFirst({
        where: { id, organizationId },
        select: { name: true, publishAt: true, timezone: true },
      });
      const { count } = await transaction.event.updateMany({
        where: { id, organizationId, version, status: 'DRAFT', publishAt: { not: null } },
        data: { publishAt: null, publishFailedAt: now, version: { increment: 1 } },
      });

      if (count > 0 && before) {
        await this.audit.record(transaction, {
          organizationId,
          action: 'EVENT_PUBLISH_FAILED',
          targetId: id,
          targetLabel: before.name,
          ...(before.publishAt && { before: { publishAt: before.publishAt.toISOString() } }),
          after: { missing: missing.join(', ') },
        });

        if (before.publishAt) {
          await writeTeamNotice(transaction, {
            kind: 'PUBLISH_FAILED',
            organizationId,
            eventId: id,
            eventName: before.name,
            scheduledFor: before.publishAt.toISOString(),
            timezone: before.timezone,
            missing: missing.map((check) => READINESS_LABELS[check]),
          });
        }
      }
    });

    this.live.publish(organizationId, { topic: 'events', eventId: id });
  }

  async listPublishFailed(limit: number): Promise<EventView[]> {
    const rows = await this.prisma.client.event.findMany({
      where: { status: 'DRAFT', publishFailedAt: { not: null } },
      orderBy: { publishFailedAt: 'desc' },
      take: limit,
      include: WITH_OCCURRENCES,
    });

    return rows.map((row) => toView(row, this.media));
  }

  async artworkIds(id: string) {
    return this.prisma.client.event.findUniqueOrThrow({
      where: { id },
      select: { coverImageId: true, logoImageId: true },
    });
  }

  /** Always a draft. Everything an organiser wrote comes across, and nothing about its sales. */
  async copy(
    transaction: TenantTransaction,
    sourceId: string,
    { name, slug, startsAt, endsAt }: EventCopy,
  ): Promise<string> {
    const source = await transaction.event.findUniqueOrThrow({ where: { id: sourceId } });
    const { eventType, summary, description, venueName, venueAddress, city } = source;
    const { timezone, minimumAge, refundPolicy, refundPolicyDetails, feeMode } = source;
    const { id } = await transaction.event.create({
      data: {
        id: this.newEventId(),
        organizationId: this.tenant.organizationId,
        name,
        slug,
        eventType,
        summary,
        description,
        venueName,
        venueAddress,
        city,
        timezone,
        minimumAge,
        refundPolicy,
        refundPolicyDetails,
        feeMode,
        occurrences: { create: { startsAt, endsAt } },
      },
      select: { id: true },
    });

    await this.assignCreator(transaction, id);

    return id;
  }

  async setCopiedArtwork(
    transaction: TenantTransaction,
    id: string,
    data: SetCopiedArtworkArgs,
  ): Promise<void> {
    await transaction.event.update({ where: { id }, data });
  }

  async setArtwork(id: string, { kind, imageId }: EventArtworkInput): Promise<EventView> {
    const column = kind === 'EVENT_COVER' ? 'coverImageId' : 'logoImageId';
    const row = await this.prisma.client.event.update({
      where: { id },
      data: { [column]: imageId },
      include: WITH_OCCURRENCES,
    });

    return toView(row, this.media);
  }

  /**
   * For TicketPulse staff, across organisations, in their transaction so the platform log is
   * written with the change. Null if there's no such event.
   */
  async setDiscovery(
    transaction: Prisma.TransactionClient,
    id: string,
    discovery: 'APPROVED' | 'REJECTED',
  ): Promise<{ name: string; organizationId: string; slug: string } | null> {
    const event = await transaction.event.findUnique({
      where: { id },
      select: { name: true, organizationId: true, slug: true },
    });

    if (event) {
      await transaction.event.update({ where: { id }, data: { discovery } });
    }

    return event;
  }

  /** A reason takes it down, and null restores it. Returns what it was, or null if it's missing. */
  async setTakedown(
    transaction: Prisma.TransactionClient,
    id: string,
    reason: string | null,
  ): Promise<{ name: string; organizationId: string; slug: string; wasDown: boolean } | null> {
    const event = await transaction.event.findUnique({
      where: { id },
      select: { name: true, organizationId: true, slug: true, takenDownAt: true },
    });

    if (!event) {
      return null;
    }

    await transaction.event.update({
      where: { id },
      data: reason
        ? { takenDownAt: event.takenDownAt ?? new Date(), takedownReason: reason }
        : { takenDownAt: null, takedownReason: null },
    });

    return {
      name: event.name,
      organizationId: event.organizationId,
      slug: event.slug,
      wasDown: event.takenDownAt !== null,
    };
  }
}
