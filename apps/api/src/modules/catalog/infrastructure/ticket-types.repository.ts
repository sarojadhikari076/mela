import { Injectable } from '@nestjs/common';
import {
  SUPPORTED_CURRENCIES,
  type EntryWindow,
  type TicketBoardOrder,
  type TicketItemType,
  type TicketKind,
  type TicketSaleMode,
  type TicketStatus,
  type TicketTypeInput,
  type TicketVisibility,
} from '@ticketpulse/contracts';
import { z } from 'zod';

import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';

import { PoolsService } from '../../inventory/index.js';
import {
  CategoryNotFoundError,
  TicketTypeEditConflictError,
  TicketTypeNotFoundError,
} from '../domain/ticket-type-errors.js';

const WITH_LINKS = {
  pools: { select: { poolId: true } },
  parents: { select: { parentId: true } },
  optionGroups: { select: { groupId: true } },
} as const;
const BOARD_ORDER = [{ position: 'asc' }, { id: 'asc' }] as const;
const currencySchema = z.enum(SUPPORTED_CURRENCIES);

export type TicketTypeRecord = {
  id: string;
  eventId: string;
  categoryId: string;
  position: number;
  name: string;
  description: string;
  itemType: TicketItemType;
  saleMode: TicketSaleMode;
  status: TicketStatus;
  visibility: TicketVisibility;
  kind: TicketKind;
  priceMinor: number;
  currency: (typeof SUPPORTED_CURRENCIES)[number];
  /** Every pool it draws on, including its own limit. */
  poolIds: string[];
  parentIds: string[];
  optionGroupIds: string[];
  salesStartsAt: Date | null;
  salesEndsAt: Date | null;
  validFrom: Date | null;
  validUntil: Date | null;
  releaseAfterId: string | null;
  minPerOrder: number;
  maxPerOrder: number;
  maxPerParent: number | null;
  minimumAge: number | null;
  imageId: string | null;
  version: number;
};

type TicketTypeRow = Omit<
  TicketTypeRecord,
  'poolIds' | 'parentIds' | 'optionGroupIds' | 'currency'
> & {
  currency: string;
  pools: { poolId: string }[];
  parents: { parentId: string }[];
  optionGroups: { groupId: string }[];
};

function toRecord(row: TicketTypeRow): TicketTypeRecord {
  const { id, eventId, categoryId, position, name, description, itemType, saleMode } = row;
  const { status, visibility, kind, priceMinor, salesStartsAt, salesEndsAt } = row;
  const { validFrom, validUntil, releaseAfterId, minPerOrder, maxPerOrder } = row;
  const { maxPerParent, minimumAge, imageId, version } = row;

  return {
    id,
    eventId,
    categoryId,
    position,
    name,
    description,
    itemType,
    saleMode,
    status,
    visibility,
    kind,
    priceMinor,
    salesStartsAt,
    salesEndsAt,
    validFrom,
    validUntil,
    releaseAfterId,
    minPerOrder,
    maxPerOrder,
    maxPerParent,
    minimumAge,
    imageId,
    version,
    currency: currencySchema.parse(row.currency),
    poolIds: row.pools.map(({ poolId }) => poolId),
    parentIds: row.parents.map(({ parentId }) => parentId),
    optionGroupIds: row.optionGroups.map(({ groupId }) => groupId),
  };
}

const toDate = (value: string | null) => (value === null ? null : new Date(value));

function columnsOf(input: TicketTypeInput) {
  const { name, description, itemType, saleMode, visibility, kind, priceMinor, currency } = input;
  const { releaseAfterId, minPerOrder, maxPerOrder, maxPerParent, minimumAge, imageId } = input;

  return {
    name,
    description,
    itemType,
    saleMode,
    visibility,
    kind,
    priceMinor,
    currency,
    releaseAfterId,
    minPerOrder,
    maxPerOrder,
    maxPerParent,
    minimumAge,
    imageId,
    salesStartsAt: toDate(input.salesStartsAt),
    salesEndsAt: toDate(input.salesEndsAt),
    validFrom: toDate(input.validFrom),
    validUntil: toDate(input.validUntil),
  };
}

@Injectable()
export class TicketTypesRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
    private readonly pools: PoolsService,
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

  create(
    eventId: string,
    input: TicketTypeInput,
    status: TicketStatus = 'ACTIVE',
  ): Promise<TicketTypeRecord> {
    const { organizationId } = this.tenant;
    const { categoryId, ownCapacity, poolIds, name } = input;

    return this.prisma.client.$transaction(async (transaction) => {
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
