import type { CategoryView } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';

import { EventsService } from '../../events/index.js';
import { PoolsService, type PoolStock } from '../../inventory/index.js';
import { MediaService, type ImageCopy } from '../../media/index.js';
import { PromoCodesService, type PromoCodeRecord } from '../../promotions/index.js';
import { shiftDate } from '../domain/event-copy.js';
import type { OptionGroupRecord } from '../infrastructure/option-groups.repository.js';
import type { TicketTypeRecord } from '../infrastructure/ticket-type-rows.js';

// One statement per row, so a large festival needs longer than the default 5 seconds.
const COPY_TIMEOUT_MS = 30_000;

export type EventCopyJob = {
  sourceId: string;
  sourceName: string;
  name: string;
  slug: string;
  startsAt: Date;
  endsAt: Date;
  shiftMs: number;
  artwork: { coverImageId: string | null; logoImageId: string | null };
  images: ImageCopy[];
  pools: PoolStock[];
  categories: CategoryView[];
  tickets: TicketTypeRecord[];
  groups: OptionGroupRecord[];
  promoCodes: PromoCodeRecord[];
};

/** Every id is replaced as it's copied, so nothing in the copy can point back at the original. */
function replaceId(ids: ReadonlyMap<string, string>, id: string): string {
  const replacement = ids.get(id);

  if (!replacement) {
    throw new Error(`Nothing was copied for ${id}`);
  }

  return replacement;
}

type CopyTicketsArgs = {
  categories: ReadonlyMap<string, string>;
  imageOf: (id: string | null) => string | null;
};

/**
 * Duplicating an event, which is a use case rather than a repository: it drives five other
 * modules' services inside one transaction and records the audit entry with them. So it lives in
 * `application/`, the layer that may depend on everything it calls.
 */
@Injectable()
export class EventCopier {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
    private readonly events: EventsService,
    private readonly pools: PoolsService,
    private readonly media: MediaService,
    private readonly promotions: PromoCodesService,
  ) {}

  /** All or nothing, so a failure can't leave a half-copied event in the organiser's list. */
  async copy(job: EventCopyJob): Promise<string> {
    const eventsLimit = await this.events.eventsLimit();

    return this.prisma.client.$transaction(
      async (transaction) => {
        const eventId = await this.events.copy(transaction, job.sourceId, { ...job, eventsLimit });
        const images = new Map(job.images.map(({ from, copy }) => [from, copy.id]));
        const imageOf = (id: string | null) => (id && images.get(id)) ?? null;

        await this.media.recordCopies(transaction, eventId, job.images);
        await this.events.setCopiedArtwork(transaction, eventId, {
          coverImageId: imageOf(job.artwork.coverImageId),
          logoImageId: imageOf(job.artwork.logoImageId),
        });

        const pools = await this.pools.copyInto(transaction, eventId, job.pools);
        const categories = await this.copyCategories(transaction, eventId, job.categories);
        const tickets = await this.copyTickets(transaction, eventId, job, {
          categories,
          imageOf,
        });

        await this.linkTickets(transaction, eventId, job.tickets, tickets, pools);
        await this.copyOptions(transaction, eventId, job.groups, tickets, pools);
        await this.promotions.copyInto(transaction, eventId, job.promoCodes, tickets, job.shiftMs);
        await this.audit.record(transaction, {
          organizationId: this.tenant.organizationId,
          action: 'EVENT_DUPLICATED',
          targetId: eventId,
          targetLabel: job.name,
          before: { copiedFrom: job.sourceName },
        });

        return eventId;
      },
      { timeout: COPY_TIMEOUT_MS },
    );
  }

  private async copyCategories(
    transaction: TenantTransaction,
    eventId: string,
    categories: readonly CategoryView[],
  ) {
    const copies = new Map<string, string>();

    for (const [position, { id, name, description }] of categories.entries()) {
      const copy = await transaction.ticketCategory.create({
        data: {
          name,
          description,
          position,
          eventId,
          organizationId: this.tenant.organizationId,
        },
      });

      copies.set(id, copy.id);
    }

    return copies;
  }

  private async copyTickets(
    transaction: TenantTransaction,
    eventId: string,
    { tickets, shiftMs }: EventCopyJob,
    { categories, imageOf }: CopyTicketsArgs,
  ) {
    const copies = new Map<string, string>();

    for (const ticket of tickets) {
      const { name, description, itemType, saleMode, status, visibility, kind } = ticket;
      const { priceMinor, currency, position, minPerOrder, maxPerOrder } = ticket;
      const { maxPerParent, minimumAge } = ticket;
      const copy = await transaction.ticketType.create({
        data: {
          eventId,
          organizationId: this.tenant.organizationId,
          categoryId: replaceId(categories, ticket.categoryId),
          position,
          name,
          description,
          itemType,
          saleMode,
          status,
          visibility,
          kind,
          priceMinor,
          currency,
          minPerOrder,
          maxPerOrder,
          maxPerParent,
          minimumAge,
          imageId: imageOf(ticket.imageId),
          salesStartsAt: shiftDate(ticket.salesStartsAt, shiftMs),
          salesEndsAt: shiftDate(ticket.salesEndsAt, shiftMs),
          validFrom: shiftDate(ticket.validFrom, shiftMs),
          validUntil: shiftDate(ticket.validUntil, shiftMs),
        },
      });

      copies.set(ticket.id, copy.id);
    }

    return copies;
  }

  /** After every ticket exists, because releases and add-ons point at each other. */
  private async linkTickets(
    transaction: TenantTransaction,
    eventId: string,
    records: readonly TicketTypeRecord[],
    tickets: ReadonlyMap<string, string>,
    pools: ReadonlyMap<string, string>,
  ) {
    const { organizationId } = this.tenant;

    for (const { id, releaseAfterId, poolIds, parentIds } of records) {
      const ticketTypeId = replaceId(tickets, id);

      if (releaseAfterId !== null) {
        await transaction.ticketType.update({
          where: { id: ticketTypeId },
          data: { releaseAfterId: replaceId(tickets, releaseAfterId) },
        });
      }

      for (const poolId of poolIds) {
        await transaction.ticketTypePool.create({
          data: { ticketTypeId, poolId: replaceId(pools, poolId), eventId, organizationId },
        });
      }

      for (const parentId of parentIds) {
        await transaction.ticketAddOn.create({
          data: {
            addOnId: ticketTypeId,
            parentId: replaceId(tickets, parentId),
            eventId,
            organizationId,
          },
        });
      }
    }
  }

  private async copyOptions(
    transaction: TenantTransaction,
    eventId: string,
    groups: readonly OptionGroupRecord[],
    tickets: ReadonlyMap<string, string>,
    pools: ReadonlyMap<string, string>,
  ) {
    const { organizationId } = this.tenant;

    for (const group of groups) {
      const { name, description, type, scope, isRequired, isSensitive } = group;
      const { id: groupId } = await transaction.optionGroup.create({
        data: {
          name,
          description,
          type,
          scope,
          isRequired,
          isSensitive,
          eventId,
          organizationId,
        },
      });

      for (const [position, choice] of group.choices.entries()) {
        await transaction.optionChoice.create({
          data: {
            groupId,
            eventId,
            organizationId,
            position,
            name: choice.name,
            priceChangeMinor: choice.priceChangeMinor,
            currency: choice.currency,
            poolId: choice.poolId && replaceId(pools, choice.poolId),
          },
        });
      }

      // A group can be attached to an archived ticket, which has stayed behind.
      for (const ticketId of group.ticketTypeIds.filter((id) => tickets.has(id))) {
        await transaction.ticketTypeOptionGroup.create({
          data: { ticketTypeId: replaceId(tickets, ticketId), groupId, eventId, organizationId },
        });
      }
    }
  }
}
