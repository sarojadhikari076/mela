import {
  isEventScoped,
  type AllocationList,
  type AllocationView,
  type SetAllocation,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { BasketService } from '../../catalog/index.js';
import { EventsService } from '../../events/index.js';
import { HoldsService } from '../../inventory/index.js';
import { EventStaffRepository } from '../../organizations/index.js';
import {
  AllocationBelowSoldError,
  BoxOfficeTicketUnavailableError,
  NotASellerError,
} from '../domain/box-office-errors.js';
import {
  AllocationsRepository,
  type AllocationRecord,
} from '../infrastructure/allocations.repository.js';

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
  ) {}

  async list(eventId: string): Promise<AllocationList> {
    await this.events.find(eventId);

    return { items: (await this.allocations.list(eventId)).map(toView) };
  }

  async set(
    eventId: string,
    { userId, ticketTypeId, quantity }: SetAllocation,
  ): Promise<AllocationView> {
    const event = await this.events.find(eventId);
    const { organizationId } = this.tenant;
    const role = await this.staff.scopedRoleOf(organizationId, userId);

    if (role === null || !isEventScoped(role)) {
      throw new NotASellerError();
    }

    const ticket = (await this.catalog.boxOfficeTickets(event.id)).find(
      ({ id }) => id === ticketTypeId,
    );

    if (!ticket) {
      throw new BoxOfficeTicketUnavailableError();
    }

    const isOnEvent = (await this.staff.eventIdsFor(organizationId, userId)).includes(event.id);
    const key = { organizationId, eventId: event.id, userId, ticketTypeId };
    const saved = await this.prisma.$transaction(async (transaction) => {
      const current = await this.allocations.lock(transaction, key);
      const before = current?.quantity ?? 0;

      if (quantity < (current?.sold ?? 0)) {
        throw new AllocationBelowSoldError();
      }

      const change = quantity - before;
      const items = ticket.poolIds.map((poolId) => ({ poolId, quantity: Math.abs(change) }));

      if (change > 0) {
        await this.holds.allocate(transaction, organizationId, items);
      } else if (change < 0) {
        await this.holds.unallocate(transaction, organizationId, items);
      }

      const allocation = await this.allocations.save(transaction, key, quantity);

      // A seller works only the events they're on, so being given tickets puts them on it.
      if (!isOnEvent) {
        await this.staff.assign(transaction, {
          organizationId,
          eventId: event.id,
          userId,
          gateIds: [],
          assignedByName: this.audit.actorName,
        });
      }

      await this.audit.record(transaction, {
        organizationId,
        action: 'ALLOCATION_CHANGED',
        targetId: allocation.id,
        targetLabel: `${ticket.name} for ${allocation.user.email} at ${event.name}`,
        before: { quantity: String(before) },
        after: { quantity: String(quantity) },
      });

      return allocation;
    });

    this.live.publish(organizationId, { topic: 'inventory', eventId: event.id });

    return toView(saved);
  }
}
