import type { EventAction, EventInput, EventReadinessCheck, EventView } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { EventPlacement } from '../../discovery/index.js';
import { MediaService } from '../../media/index.js';
import { writeBuyerPush } from '../../notifications/index.js';
import { writeTeamNotice } from '../../organizations/index.js';
import { OrganizationLimits } from '../../platform-settings/index.js';
import {
  EventEditConflictError,
  EventNotEditableError,
  EventNotFoundError,
} from '../domain/event-errors.js';
import { AUDIT_ACTION_OF, EDITABLE_STATUSES, nextStatus } from '../domain/event-lifecycle.js';
import { movesItsBuyers } from '../domain/event-moves.js';
import { countLiveEvents } from '../infrastructure/event-counts.js';
import { toView, WITH_OCCURRENCES } from '../infrastructure/event-rows.js';
import { EventsRepository } from '../infrastructure/events.repository.js';

/**
 * Everything that changes an event and has to be noticed: the audit entry, the domain event, the
 * notice to the people who run events, and the signal that refreshes an open dashboard. Each one
 * is a use case, so it owns its transaction and the repository is only asked for data.
 *
 * The transaction must cover the write and its audit entry together, or a crash could leave a
 * published event nobody can account for (doc 09). The live signal goes out after the commit,
 * because a reader told to refresh before then would read the old row.
 */
@Injectable()
export class EventTransitions {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly database: PrismaService,
    private readonly events: EventsRepository,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly media: MediaService,
    private readonly live: LivePublisher,
    private readonly limits: OrganizationLimits,
    private readonly clock: Clock,
    private readonly placement: EventPlacement,
  ) {}

  /**
   * An organiser's own edit. A fee-mode change is audited, because it changes what buyers pay. The
   * venue and artists are found or made first, outside the transaction (decision 532).
   */
  async update(id: string, version: number, input: EventInput): Promise<EventView> {
    const placement = await this.placement.resolve(input);

    return this.prisma.client.$transaction(async (transaction) => {
      const before = await this.events.detailsIn(transaction, id);
      const count = await this.events.updateDetails(transaction, {
        id,
        version,
        input,
        editableStatuses: EDITABLE_STATUSES,
        placement,
      });

      if (count === 0) {
        if (!before) {
          throw new EventNotFoundError();
        }

        throw EDITABLE_STATUSES.includes(before.status)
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

      await this.placement.writeLineup(transaction, id, this.tenant.organizationId, placement);

      // Its buyers hear in Mela that it moved, in the same transaction (decision 1050).
      if (before && movesItsBuyers(before, input)) {
        await writeBuyerPush(transaction, { kind: 'EVENT_CHANGED', eventId: id, change: 'MOVED' });
      }

      return this.events.viewIn(transaction, id);
    });
  }

  /**
   * Publishing, cancelling, archiving and going back to a draft. Also checks the version, so an
   * action can't land on an event someone has just changed. The outbox isn't tenant-owned, so the
   * tenant client refuses it, and this scopes every query itself.
   */
  async transition(id: string, version: number, action: EventAction): Promise<EventView> {
    const { organizationId } = this.tenant;
    const status = nextStatus(action);
    const liveLimit =
      status === 'PUBLISHED' ? await this.limits.limitFor(organizationId, 'eventsLive') : null;

    const view = await this.database.$transaction(async (transaction) => {
      const before = await transaction.event.findFirst({
        where: { id, organizationId },
        select: { status: true, name: true, isFunction: true },
      });

      // Decision 496: publishing takes a live place, checked here so two publishes can't both fit.
      // A palace family's function takes none (decision 936).
      if (liveLimit !== null && before?.isFunction !== true) {
        await this.limits.assertRoom(transaction, {
          organizationId,
          key: 'eventsLive',
          max: liveLimit,
          count: () => countLiveEvents(transaction, organizationId, this.clock.now()),
        });
      }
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

  /**
   * The job's own path, when a scheduled publish finds the event isn't ready. It tells the people
   * who could fix it, which is why this writes a team notice as well as an audit entry.
   */
  async markPublishFailed(
    id: string,
    version: number,
    now: Date,
    missing: readonly EventReadinessCheck[],
  ): Promise<void> {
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

      if (count === 0 || !before) {
        return;
      }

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
          // By name, so each reader's email says them in their own language (decision 442).
          missing: [...missing],
        });
      }
    });

    this.live.publish(organizationId, { topic: 'events', eventId: id });
  }
}
