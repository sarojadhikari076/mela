import { randomUUIDv7 } from 'node:crypto';

import { EVENT_STATUSES, isEventScoped } from '@mela/contracts';
import type {
  CurrencyCode,
  EventArtworkInput,
  EventInput,
  EventList,
  EventStatus,
  EventView,
  ListEventsQuery,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { everyWord, pageWindow, tabCounts, toPage } from '#core/http/pagination.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';

import type { Placement } from '../../discovery/index.js';
import { MediaService } from '../../media/index.js';
import { assignEventCreator } from '../../organizations/index.js';
import { OrganizationLimits } from '../../platform-settings/index.js';

import { countEvents } from './event-counts.js';
import { detailsOf, SEARCHED_FIELDS, toView, WITH_LINEUP, WITH_OCCURRENCES } from './event-rows.js';

/** Left out of the list, and of its "All" count, until someone asks for it by its status. */
const HIDDEN_UNTIL_ASKED: EventStatus = 'ARCHIVED';

/** `eventsLimit` is read before the copy's transaction opens, as every limit is. */
export type EventCopy = {
  name: string;
  slug: string;
  startsAt: Date;
  endsAt: Date;
  eventsLimit: number;
};

type SetCopiedArtworkArgs = { coverImageId: string | null; logoImageId: string | null };

/**
 * One organisation's events. Every read and write here goes through the tenant client, which
 * refuses anything it cannot scope, so nothing in this file has to remember to add the
 * organisation. The reads that deliberately cross organisations are in
 * `public-events.repository.ts`, and the writes that also record an audit entry, publish a domain
 * event or signal the dashboard are in `application/event-transitions.service.ts`: this file does
 * data access and nothing else.
 */
/** An organiser's edit: which event, at which version, and what it may still be changed from. */
type UpdateDetailsArgs = {
  id: string;
  version: number;
  input: EventInput;
  editableStatuses: readonly EventView['status'][];
  placement: Placement;
};

/** A new event's place, and the step that writes its lineup inside the same transaction. */
export type Placed = {
  placement: Placement;
  writeLineup: (transaction: TenantTransaction, eventId: string) => Promise<void>;
};

/** The city and venue columns a placement sets; one it doesn't mention is left as it is. */
function placementColumns({ cityId, venueId }: Placement) {
  return {
    ...(cityId !== undefined && { cityId }),
    ...(venueId !== undefined && { venueId }),
  };
}

/** An event to make: its details, address, currency and place, and whether a booking made it. */
export type NewEvent = {
  input: EventInput;
  slug: string;
  currency: CurrencyCode;
  placed: Placed;
  isFunction: boolean;
};

@Injectable()
export class EventsRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly media: MediaService,
    private readonly limits: OrganizationLimits,
  ) {}

  /** A palace family's function (`isFunction`) takes none of the plan's events (decision 936). */
  async create({ input, slug, currency, placed, isFunction }: NewEvent): Promise<EventView> {
    const id = this.newEventId();
    const organizationId = this.tenant.organizationId;
    const eventsLimit = isFunction ? null : await this.eventsLimit();
    const row = await this.prisma.client.$transaction(async (transaction) => {
      if (eventsLimit !== null) {
        await this.limits.assertRoom(transaction, {
          organizationId,
          key: 'eventsTotal',
          max: eventsLimit,
          count: () => countEvents(transaction, organizationId),
        });
      }

      await transaction.event.create({
        data: {
          ...detailsOf(input),
          ...placementColumns(placed.placement),
          id,
          organizationId: this.tenant.organizationId,
          slug,
          currency,
          isFunction,
          occurrences: {
            create: { startsAt: new Date(input.startsAt), endsAt: new Date(input.endsAt) },
          },
        },
      });

      await this.assignCreator(transaction, id);
      await placed.writeLineup(transaction, id);

      return transaction.event.findUniqueOrThrow({ where: { id }, include: WITH_LINEUP });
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

  /**
   * Event managers manage what they create, so they never make an event they can't see. An event
   * made with nobody acting, a palace family's function (P2c), has no creator to assign.
   */
  private async assignCreator(transaction: TenantTransaction, eventId: string): Promise<void> {
    const member = this.tenant.memberOrNull;

    if (member && isEventScoped(member.role)) {
      await assignEventCreator(transaction, {
        organizationId: this.tenant.organizationId,
        eventId,
        userId: member.userId,
        assignedByName: this.audit.actorName,
      });
    }
  }

  /**
   * Reads through occurrences, because that's where the start date a list sorts by lives. The
   * tabs' counts group events under the search alone, and each event has exactly one occurrence
   * (`WITH_OCCURRENCES`), so they count the rows each tab lists.
   */
  async list(query: ListEventsQuery): Promise<EventList> {
    const { q, status, sort, dir } = query;
    const searched = { AND: everyWord(q, SEARCHED_FIELDS) };
    const event = { ...searched, status: status ?? { not: HIDDEN_UNTIL_ASKED } };
    const [rows, total, groups] = await Promise.all([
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
      this.prisma.client.event.groupBy({ by: ['status'], where: searched, _count: { _all: true } }),
    ]);

    return {
      ...toPage(
        rows.map(({ event: row, ...occurrence }) =>
          toView({ ...row, occurrences: [occurrence] }, this.media),
        ),
        total,
        query,
      ),
      counts: tabCounts(EVENT_STATUSES, groups, (each) => each !== HIDDEN_UNTIL_ASKED),
    };
  }

  /**
   * Newest first. With `endingAfter`, only events with a night still to finish by then, so a venue
   * with a year of weekly gigs, or old ones never archived, still finds tonight's within the limit.
   */
  async listPublished(limit: number, endingAfter?: Date): Promise<EventView[]> {
    const rows = await this.prisma.client.event.findMany({
      where: {
        status: 'PUBLISHED',
        ...(endingAfter && { occurrences: { some: { endsAt: { gt: endingAfter } } } }),
      },
      orderBy: { id: 'desc' },
      take: limit,
      include: WITH_OCCURRENCES,
    });

    return rows.map((row) => toView(row, this.media));
  }

  /** What the bell shows: a scheduled publish that didn't go ahead, until someone dismisses it. */
  async listPublishFailed(limit: number): Promise<EventView[]> {
    const rows = await this.prisma.client.event.findMany({
      where: { status: 'DRAFT', publishFailedAt: { not: null } },
      orderBy: { publishFailedAt: 'desc' },
      take: limit,
      include: WITH_OCCURRENCES,
    });

    return rows.map((row) => toView(row, this.media));
  }

  async find(id: string, withLineup = false): Promise<EventView | null> {
    const row = await this.prisma.client.event.findUnique({
      where: { id },
      include: withLineup ? WITH_LINEUP : WITH_OCCURRENCES,
    });

    return row && toView(row, this.media);
  }

  /** Scoped like `find`, so another organisation's address answers as missing. */
  async findBySlug(slug: string, withLineup = false): Promise<EventView | null> {
    const row = await this.prisma.client.event.findUnique({
      where: { slug },
      include: withLineup ? WITH_LINEUP : WITH_OCCURRENCES,
    });

    return row && toView(row, this.media);
  }

  /** Inside someone else's transaction, so a use case can read what it is about to change. */
  detailsIn(transaction: TenantTransaction, id: string) {
    return transaction.event.findUnique({
      where: { id },
      select: {
        name: true,
        status: true,
        feeMode: true,
        publishAt: true,
        timezone: true,
        // Where and when, so an edit that moves a published event tells its buyers (1050).
        venueName: true,
        venueAddress: true,
        city: true,
        occurrences: { select: { startsAt: true, endsAt: true }, take: 1 },
      },
    });
  }

  /** The view as it stands inside a transaction, which is what every write answers with. */
  async viewIn(transaction: TenantTransaction, id: string): Promise<EventView> {
    return toView(
      await transaction.event.findUniqueOrThrow({ where: { id }, include: WITH_LINEUP }),
      this.media,
    );
  }

  /**
   * The version check and the write are one statement, so parallel edits can't both win. Returns
   * how many rows changed: zero means the version moved on, or the event isn't editable.
   */
  async updateDetails(
    transaction: TenantTransaction,
    { id, version, input, editableStatuses, placement }: UpdateDetailsArgs,
  ): Promise<number> {
    const { count } = await transaction.event.updateMany({
      where: { id, version, status: { in: [...editableStatuses] } },
      data: { ...detailsOf(input), ...placementColumns(placement), version: { increment: 1 } },
    });

    // Events have one occurrence until multi-day scheduling arrives.
    if (count > 0) {
      await transaction.occurrence.updateMany({
        where: { eventId: id },
        data: { startsAt: new Date(input.startsAt), endsAt: new Date(input.endsAt) },
      });
    }

    return count;
  }

  async artworkIds(id: string) {
    return this.prisma.client.event.findUniqueOrThrow({
      where: { id },
      select: { coverImageId: true, logoImageId: true },
    });
  }

  /** How many events the plan allows, read before a transaction that creates one. */
  eventsLimit(): Promise<number> {
    return this.limits.limitFor(this.tenant.organizationId, 'eventsTotal');
  }

  /** Always a draft. Everything an organiser wrote comes across, and nothing about its sales. */
  async copy(
    transaction: TenantTransaction,
    sourceId: string,
    { name, slug, startsAt, endsAt, eventsLimit }: EventCopy,
  ): Promise<string> {
    // A copy is an event like any other, so it takes a place under the same limit (decision 496).
    await this.limits.assertRoom(transaction, {
      organizationId: this.tenant.organizationId,
      key: 'eventsTotal',
      max: eventsLimit,
      count: () => countEvents(transaction, this.tenant.organizationId),
    });

    const source = await transaction.event.findUniqueOrThrow({ where: { id: sourceId } });
    const { eventType, summary, description, venueName, venueAddress, city } = source;
    const { timezone, minimumAge, refundPolicy, refundPolicyDetails, feeMode } = source;
    const { isListed, currency } = source;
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
        currency,
        minimumAge,
        refundPolicy,
        refundPolicyDetails,
        feeMode,
        isListed,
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
}
