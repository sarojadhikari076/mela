import {
  isEventScoped,
  type AllocationList,
  type AllocationView,
  type SetAllocations,
} from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { BasketService } from '../../catalog/index.js';
import { EventsService } from '../../events/index.js';
import { HoldsService } from '../../inventory/index.js';
import { EventStaffRepository } from '../../organizations/index.js';
import { OrganizationLimits } from '../../platform-settings/index.js';
import {
  AllocationBelowSoldError,
  BoxOfficeTicketUnavailableError,
  NotASellerError,
} from '../domain/box-office-errors.js';
import {
  AllocationsRepository,
  type AllocationRecord,
  type LockedAllocation,
} from '../infrastructure/allocations.repository.js';

type SellerAt = { organizationId: string; eventId: string; userId: string; eventName: string };

type AllocationChange = {
  ticket: { id: string; name: string };
  quantity: number;
  locked: LockedAllocation | undefined;
};

function toView({
  id,
  userId,
  user,
  ticketTypeId,
  ticketType,
  quantity,
  sold,
  updatedAt,
}: AllocationRecord): AllocationView {
  return {
    id,
    userId,
    sellerName: user.name,
    sellerEmail: user.email,
    ticketTypeId,
    ticketName: ticketType.name,
    quantity,
    sold,
    left: quantity - sold,
    updatedAt: updatedAt.toISOString(),
  };
}

/**
 * Setting places aside for a seller (decision 457). The allocation and the pools it comes out of
 * change in one transaction, the pools by the same conditional update a hold uses, so an
 * allocation fails cleanly when the places are gone and never takes what online buyers hold.
 */
@Injectable()
export class AllocationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly catalog: BasketService,
    private readonly holds: HoldsService,
    private readonly allocations: AllocationsRepository,
    private readonly staff: EventStaffRepository,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
    private readonly live: LivePublisher,
    private readonly limits: OrganizationLimits,
  ) {}

  async list(eventId: string): Promise<AllocationList> {
    await this.events.find(eventId);

    return { items: (await this.allocations.list(eventId)).map(toView) };
  }

  /**
   * Sets aside several tickets for one seller in one transaction, which lands whole or not at all
   * (decision 459). The seller's allocations are locked, then every pool changes in id order: the
   * order a sale takes them in. A ticket set to none, with nothing sold, is taken off the list.
   */
  async set(eventId: string, { userId, items }: SetAllocations): Promise<AllocationList> {
    const event = await this.events.find(eventId);
    const { organizationId } = this.tenant;
    const role = await this.staff.scopedRoleOf(organizationId, userId);

    if (role === null || !isEventScoped(role)) {
      throw new NotASellerError();
    }

    const lines = await this.linesFor(event.id, items);
    const isOnEvent = (await this.staff.eventIdsFor(organizationId, userId)).includes(event.id);
    const seller = { organizationId, eventId: event.id, userId };
    const max = await this.limits.limitFor(organizationId, 'boxOfficeSellers');

    const saved = await this.prisma.$transaction(async (transaction) => {
      // Decision 496: a new seller takes one of the organisation's places; one already selling
      // anywhere in it doesn't take another.
      const sellers = await this.allocations.sellers(transaction, organizationId);

      await this.limits.assertRoom(transaction, {
        organizationId,
        key: 'boxOfficeSellers',
        max,
        adding: sellers.includes(userId) ? 0 : 1,
        count: async () => (await this.allocations.sellers(transaction, organizationId)).length,
      });

      const current = await this.allocations.lockSeller(transaction, seller);
      const changes = lines.map(({ ticket, quantity }) => {
        const locked = current.get(ticket.id);

        if (quantity < (locked?.sold ?? 0)) {
          throw new AllocationBelowSoldError();
        }

        return { ticket, quantity, locked };
      });

      await this.holds.reallocate(
        transaction,
        organizationId,
        changes.flatMap(({ ticket, quantity, locked }) =>
          ticket.poolIds.map((poolId) => ({ poolId, change: quantity - (locked?.quantity ?? 0) })),
        ),
      );

      const allocations: AllocationRecord[] = [];

      for (const change of changes) {
        const allocation = await this.write(
          transaction,
          { ...seller, eventName: event.name },
          change,
        );

        if (allocation) {
          allocations.push(allocation);
        }
      }

      // A seller works only the events they're on, so being given tickets puts them on it.
      if (!isOnEvent && allocations.length > 0) {
        await this.staff.assign(transaction, {
          organizationId,
          eventId: event.id,
          userId,
          gateIds: [],
          assignedByName: this.audit.actorName,
        });
      }

      return allocations;
    });

    this.live.publish(organizationId, { topic: 'inventory', eventId: event.id });

    return { items: saved.map(toView) };
  }

  /** The tickets named, as the box office sells them. One that isn't sold there refuses it all. */
  private async linesFor(eventId: string, items: SetAllocations['items']) {
    const tickets = new Map(
      (await this.catalog.boxOfficeTickets(eventId)).map((ticket) => [ticket.id, ticket]),
    );

    return items.map(({ ticketTypeId, quantity }) => {
      const ticket = tickets.get(ticketTypeId);

      if (!ticket) {
        throw new BoxOfficeTicketUnavailableError();
      }

      return { ticket, quantity };
    });
  }

  /**
   * One ticket's new number, audited when it changed. Null when the seller is left with none of
   * it and sold none, which takes it off the list rather than leaving "0 of 0".
   */
  private async write(
    transaction: Prisma.TransactionClient,
    { eventName, ...seller }: SellerAt,
    { ticket, quantity, locked }: AllocationChange,
  ): Promise<AllocationRecord | null> {
    const before = locked?.quantity ?? 0;
    const label = (email: string) => `${ticket.name} for ${email} at ${eventName}`;

    if (quantity === 0 && (locked?.sold ?? 0) === 0) {
      if (locked) {
        const removed = await this.allocations.remove(transaction, locked.id);

        await this.audit.record(transaction, {
          organizationId: seller.organizationId,
          action: 'ALLOCATION_CHANGED',
          targetId: locked.id,
          targetLabel: label(removed.user.email),
          before: { quantity: String(before) },
          after: { quantity: '0' },
        });
      }

      return null;
    }

    const allocation = await this.allocations.save(
      transaction,
      { ...seller, ticketTypeId: ticket.id },
      quantity,
    );

    if (quantity !== before) {
      await this.audit.record(transaction, {
        organizationId: seller.organizationId,
        action: 'ALLOCATION_CHANGED',
        targetId: allocation.id,
        targetLabel: label(allocation.user.email),
        before: { quantity: String(before) },
        after: { quantity: String(quantity) },
      });
    }

    return allocation;
  }
}
