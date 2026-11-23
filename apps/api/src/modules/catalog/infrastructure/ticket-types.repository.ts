import type { EntryWindow, TicketBoardOrder, TicketStatus, TicketTypeInput } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';

import { PoolsService } from '../../inventory/index.js';
import { OrganizationLimits } from '../../platform-settings/index.js';
import {
  CategoryNotFoundError,
  TicketTypeEditConflictError,
  TicketTypeNotFoundError,
} from '../domain/ticket-type-errors.js';

import { columnsOf, toRecord, WITH_LINKS, type TicketTypeRecord } from './ticket-type-rows.js';

const BOARD_ORDER = [{ position: 'asc' }, { id: 'asc' }] as const;

@Injectable()
export class TicketTypesRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
    private readonly pools: PoolsService,
    private readonly limits: OrganizationLimits,
  ) {}

  async list(eventId: string): Promise<TicketTypeRecord[]> {
    const rows = await this.prisma.client.ticketType.findMany({
      where: { eventId },
      orderBy: [...BOARD_ORDER],
      include: WITH_LINKS,
    });

    return rows.map(toRecord);
  }

  /**
   * Just the windows, for the door. Only the tickets that have one, because nearly none do and
   * this is read on every scan and put on every phone.
   */
  async entryWindows(eventId: string): Promise<EntryWindow[]> {
    const rows = await this.prisma.client.ticketType.findMany({
      where: { eventId, OR: [{ validFrom: { not: null } }, { validUntil: { not: null } }] },
      select: { id: true, validFrom: true, validUntil: true },
      orderBy: { id: 'asc' },
    });

    return rows.map(({ id, validFrom, validUntil }) => ({
      ticketTypeId: id,
      from: validFrom?.toISOString() ?? null,
      until: validUntil?.toISOString() ?? null,
    }));
  }

  async listForEvents(eventIds: string[]): Promise<TicketTypeRecord[]> {
    const rows = await this.prisma.client.ticketType.findMany({
      where: { eventId: { in: eventIds } },
      include: WITH_LINKS,
    });

    return rows.map(toRecord);
  }

  /**
   * Whether any place has been counted against this ticket: an order, even a refunded one whose
   * places stayed sold, or a box office allocation. A basket's holds are left out: they lapse
   * within minutes, and a sale from one records the pools it was held on.
   */
  async isCounted(id: string): Promise<boolean> {
    const [ordered, allocated] = await Promise.all([
      this.prisma.client.order.findFirst({
        where: { items: { some: { ticketTypeId: id } } },
        select: { id: true },
      }),
      this.prisma.client.allocation.findFirst({
        where: { ticketTypeId: id },
        select: { id: true },
      }),
    ]);

    return ordered !== null || allocated !== null;
  }

  async find(id: string, eventId: string): Promise<TicketTypeRecord | null> {
    const row = await this.prisma.client.ticketType.findFirst({
      where: { id, eventId },
      include: WITH_LINKS,
    });

    return row && toRecord(row);
  }

  private async writeLinks(
    transaction: TenantTransaction,
    id: string,
    eventId: string,
    poolIds: string[],
    { parentIds, optionGroupIds }: Pick<TicketTypeInput, 'parentIds' | 'optionGroupIds'>,
  ): Promise<void> {
    const { organizationId } = this.tenant;
    const scope = { eventId, organizationId };

    await transaction.ticketTypePool.deleteMany({ where: { ticketTypeId: id } });
    await transaction.ticketAddOn.deleteMany({ where: { addOnId: id } });
    await transaction.ticketTypeOptionGroup.deleteMany({ where: { ticketTypeId: id } });

    for (const poolId of poolIds) {
      await transaction.ticketTypePool.create({ data: { ticketTypeId: id, poolId, ...scope } });
    }

    for (const parentId of parentIds) {
      await transaction.ticketAddOn.create({ data: { addOnId: id, parentId, ...scope } });
    }

    for (const groupId of optionGroupIds) {
      await transaction.ticketTypeOptionGroup.create({
        data: { ticketTypeId: id, groupId, ...scope },
      });
    }
  }

  /** Takes the row lock moves use, so a new card can't land on a position being rewritten. */
  private async lockCategory(
    transaction: TenantTransaction,
    id: string,
    eventId: string,
  ): Promise<void> {
    const { count } = await transaction.ticketCategory.updateMany({
      where: { id, eventId },
      data: { updatedAt: new Date() },
    });

    if (count === 0) {
      throw new CategoryNotFoundError();
    }
  }

  private async nextPosition(
    transaction: TenantTransaction,
    categoryId: string,
    eventId: string,
  ): Promise<number> {
    const last = await transaction.ticketType.findFirst({
      where: { categoryId, eventId },
      orderBy: { position: 'desc' },
      select: { position: true },
    });

    return (last?.position ?? -1) + 1;
  }

  async create(
    eventId: string,
    input: TicketTypeInput,
    status: TicketStatus = 'ACTIVE',
  ): Promise<TicketTypeRecord> {
    const { organizationId } = this.tenant;
    const { categoryId, ownCapacity, poolIds, name } = input;
    const max = await this.limits.limitFor(organizationId, 'ticketTypesPerEvent');

    return this.prisma.client.$transaction(async (transaction) => {
      // Decision 496: archived tickets still count, because they still sit on the event.
      await this.limits.assertRoom(transaction, {
        organizationId,
        key: 'ticketTypesPerEvent',
        scope: eventId,
        max,
        count: () => transaction.ticketType.count({ where: { eventId } }),
      });
      await this.lockCategory(transaction, categoryId, eventId);

      const ownPool =
        ownCapacity === null
          ? []
          : [
              await this.pools.createDedicated(transaction, eventId, {
                name,
                capacity: ownCapacity,
              }),
            ];
      const { id } = await transaction.ticketType.create({
        data: {
          ...columnsOf(input),
          status,
          eventId,
          organizationId,
          categoryId,
          position: await this.nextPosition(transaction, categoryId, eventId),
        },
      });

      await this.writeLinks(transaction, id, eventId, [...ownPool, ...poolIds], input);

      return toRecord(
        await transaction.ticketType.findUniqueOrThrow({ where: { id }, include: WITH_LINKS }),
      );
    });
  }

  /** `ownPoolId` is the pool behind the ticket's current limit, when it has one. */
  update(
    id: string,
    eventId: string,
    version: number,
    input: TicketTypeInput,
    ownPoolId: string | null,
  ): Promise<TicketTypeRecord> {
    const { ownCapacity, poolIds, name } = input;

    return this.prisma.client.$transaction(async (transaction) => {
      const { count } = await transaction.ticketType.updateMany({
        where: { id, eventId, version },
        data: { ...columnsOf(input), version: { increment: 1 } },
      });

      if (count === 0) {
        const exists = await transaction.ticketType.findFirst({
          where: { id, eventId },
          select: { id: true },
        });

        throw exists ? new TicketTypeEditConflictError() : new TicketTypeNotFoundError();
      }

      let ownPool = ownPoolId;

      if (ownCapacity === null && ownPoolId !== null) {
        // The pool row stays, unlinked, because expired holds still point at it.
        await this.pools.assertUnused(transaction, ownPoolId);
        ownPool = null;
      } else if (ownCapacity !== null && ownPoolId !== null) {
        await this.pools.updateDedicated(transaction, ownPoolId, { name, capacity: ownCapacity });
      } else if (ownCapacity !== null) {
        ownPool = await this.pools.createDedicated(transaction, eventId, {
          name,
          capacity: ownCapacity,
        });
      }

      await this.writeLinks(
        transaction,
        id,
        eventId,
        [...(ownPool === null ? [] : [ownPool]), ...poolIds],
        input,
      );

      return toRecord(
        await transaction.ticketType.findUniqueOrThrow({ where: { id }, include: WITH_LINKS }),
      );
    });
  }

  async setStatus(id: string, eventId: string, status: TicketStatus): Promise<TicketTypeRecord> {
    const { count } = await this.prisma.client.ticketType.updateMany({
      where: { id, eventId },
      data: { status },
    });

    if (count === 0) {
      throw new TicketTypeNotFoundError();
    }

    return toRecord(
      await this.prisma.client.ticketType.findUniqueOrThrow({
        where: { id },
        include: WITH_LINKS,
      }),
    );
  }

  /**
   * Says where the card should go rather than which numbers to write, so a board that's slightly
   * out of date still does what the organiser meant. Locking the target category keeps two moves
   * into it from interleaving. Leaving gaps in the old category is harmless.
   */
  async move(
    id: string,
    eventId: string,
    categoryId: string,
    beforeTicketTypeId: string | null,
  ): Promise<void> {
    await this.prisma.client.$transaction(async (transaction) => {
      await this.lockCategory(transaction, categoryId, eventId);

      const cards = await transaction.ticketType.findMany({
        where: { categoryId, eventId, id: { not: id } },
        orderBy: [...BOARD_ORDER],
        select: { id: true, position: true },
      });
      const { count } = await transaction.ticketType.updateMany({
        where: { id, eventId },
        data: { categoryId },
      });

      if (count === 0) {
        throw new TicketTypeNotFoundError();
      }

      const before = cards.findIndex((card) => card.id === beforeTicketTypeId);
      const target = before === -1 ? cards.length : before;
      const order = [...cards.slice(0, target), { id, position: -1 }, ...cards.slice(target)];

      for (const [position, card] of order.entries()) {
        if (card.position !== position) {
          await transaction.ticketType.update({ where: { id: card.id }, data: { position } });
        }
      }
    });
  }

  async boardOrder(eventId: string): Promise<TicketBoardOrder> {
    const categories = await this.prisma.client.ticketCategory.findMany({
      where: { eventId },
      orderBy: [...BOARD_ORDER],
      select: { id: true },
    });
    const tickets = await this.prisma.client.ticketType.findMany({
      where: { eventId },
      orderBy: [...BOARD_ORDER],
      select: { id: true, categoryId: true },
    });

    return {
      categories: categories.map(({ id }) => ({
        id,
        ticketTypeIds: tickets.filter(({ categoryId }) => categoryId === id).map((row) => row.id),
      })),
    };
  }
}
