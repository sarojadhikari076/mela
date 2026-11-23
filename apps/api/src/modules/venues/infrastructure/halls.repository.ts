import {
  isUuid,
  type HallInput,
  type HallView,
  type ShiftInput,
  type ShiftView,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';

import type { HallParts } from '../domain/hall-combination.js';

/** Archived halls and shifts stay for the bookings that name them, and leave every list. */
const IN_USE = { archivedAt: null } as const;

const HALL_VIEW = {
  id: true,
  name: true,
  seatedCapacity: true,
  floatingCapacity: true,
  parts: { select: { partId: true }, orderBy: { partId: 'asc' } },
  rents: {
    where: { shift: IN_USE },
    select: { shiftId: true, amountMinor: true },
    orderBy: { shiftId: 'asc' },
  },
} as const;

const SHIFT_VIEW = { id: true, name: true, startMinute: true, endMinute: true } as const;

type HallRow = Omit<HallView, 'partIds'> & { parts: { partId: string }[] };

function toHall({ parts, ...hall }: HallRow): HallView {
  return { ...hall, partIds: parts.map(({ partId }) => partId) };
}

/** The hall's own columns; its parts and rents are rows of their own. */
const hallColumns = ({ name, seatedCapacity, floatingCapacity }: HallInput) => ({
  name,
  seatedCapacity,
  floatingCapacity,
});

/**
 * A venue's halls, the parts a combined hall stands on, its shifts and each hall's rent for a shift
 * (decisions 662 and 672). Every row carries the organisation, and every link includes it, so the
 * database refuses a part or rent that reaches into another venue whatever the code does.
 */
@Injectable()
export class HallsRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
  ) {}

  /**
   * Changes to one venue's halls and shifts go one at a time, so one can't combine a hall while
   * another archives it. Held until the transaction ends, which works through PgBouncer.
   */
  async lock(transaction: TenantTransaction): Promise<void> {
    const key = `venue:halls:${this.tenant.organizationId}`;

    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  }

  /** Pass `transaction` when reading inside one, so the read uses its connection. */
  async halls(transaction?: TenantTransaction): Promise<HallView[]> {
    const rows = await (transaction ?? this.prisma.client).hall.findMany({
      where: IN_USE,
      orderBy: { id: 'asc' },
      select: HALL_VIEW,
    });

    return rows.map(toHall);
  }

  shifts(transaction?: TenantTransaction): Promise<ShiftView[]> {
    return (transaction ?? this.prisma.client).shift.findMany({
      where: IN_USE,
      orderBy: [{ startMinute: 'asc' }, { id: 'asc' }],
      select: SHIFT_VIEW,
    });
  }

  /**
   * Locks a hall row in use against a hold for the rest of the transaction: a hold's blocks and its
   * booking reference the hall, and that reference takes a key-share lock this one waits for and
   * refuses (decision 678). False when there is no such hall in use here.
   */
  async lockHall(transaction: TenantTransaction, id: string): Promise<boolean> {
    if (!isUuid(id)) {
      return false;
    }

    const rows = await transaction.$queryRaw<{ id: string }[]>`
      SELECT id FROM hall
      WHERE id = ${id}::uuid AND organization_id = ${this.tenant.organizationId}::uuid
        AND archived_at IS NULL
      FOR UPDATE`;

    return rows.length > 0;
  }

  /** The same for a shift, with its times as they stand. Null when there is no such shift in use. */
  async lockShift(
    transaction: TenantTransaction,
    id: string,
  ): Promise<{ startMinute: number; endMinute: number } | null> {
    if (!isUuid(id)) {
      return null;
    }

    const [row] = await transaction.$queryRaw<{ startMinute: number; endMinute: number }[]>`
      SELECT start_minute AS "startMinute", end_minute AS "endMinute" FROM shift
      WHERE id = ${id}::uuid AND organization_id = ${this.tenant.organizationId}::uuid
        AND archived_at IS NULL
      FOR UPDATE`;

    return row ?? null;
  }

  /**
   * For a hold (decision 678): key-share locks on a slot's hall, the halls it stands on and its
   * shift, held to the end of the hold's transaction. A change to their times, parts or archiving
   * locks the row `FOR UPDATE`, so it waits for the hold, or the hold waits for it and then reads
   * what it committed. Ids in order, so two holds never deadlock.
   */
  async lockForHold(
    transaction: TenantTransaction,
    hallId: string,
    shiftId: string,
  ): Promise<void> {
    const organizationId = this.tenant.organizationId;

    await transaction.$queryRaw`
      SELECT id FROM hall
      WHERE organization_id = ${organizationId}::uuid
        AND (id = ${hallId}::uuid
             OR id IN (SELECT part_id FROM hall_part WHERE hall_id = ${hallId}::uuid))
      ORDER BY id
      FOR KEY SHARE`;
    await transaction.$queryRaw`
      SELECT id FROM shift
      WHERE id = ${shiftId}::uuid AND organization_id = ${organizationId}::uuid
      FOR KEY SHARE`;
  }

  /** The venue's halls in use, as the combination rules need them, read under the lock. */
  async hallParts(transaction: TenantTransaction): Promise<HallParts[]> {
    const rows = await transaction.hall.findMany({
      where: IN_USE,
      select: { id: true, parts: { select: { partId: true } } },
    });

    return rows.map(({ id, parts }) => ({ id, partIds: parts.map(({ partId }) => partId) }));
  }

  async shiftIds(transaction: TenantTransaction): Promise<string[]> {
    const rows = await transaction.shift.findMany({ where: IN_USE, select: { id: true } });

    return rows.map(({ id }) => id);
  }

  async createHall(transaction: TenantTransaction, input: HallInput): Promise<HallView> {
    const { organizationId } = this.tenant;
    const { id } = await transaction.hall.create({
      data: { ...hallColumns(input), organizationId },
      select: { id: true },
    });

    await this.link(transaction, id, input);

    return this.hallIn(transaction, id);
  }

  /** Null when there is no such hall in use. Its parts and rents are replaced, not merged. */
  async updateHall(
    transaction: TenantTransaction,
    id: string,
    input: HallInput,
  ): Promise<HallView | null> {
    const { count } = isUuid(id)
      ? await transaction.hall.updateMany({ where: { id, ...IN_USE }, data: hallColumns(input) })
      : { count: 0 };

    if (count === 0) {
      return null;
    }

    await transaction.hallPart.deleteMany({ where: { hallId: id } });
    await transaction.hallRent.deleteMany({ where: { hallId: id } });
    await this.link(transaction, id, input);

    return this.hallIn(transaction, id);
  }

  /** The name it had, or null when there was no such hall in use. */
  async archiveHall(transaction: TenantTransaction, id: string, at: Date): Promise<string | null> {
    const hall = isUuid(id)
      ? await transaction.hall.findFirst({ where: { id, ...IN_USE }, select: { name: true } })
      : null;

    if (hall) {
      await transaction.hall.updateMany({ where: { id }, data: { archivedAt: at } });
    }

    return hall?.name ?? null;
  }

  createShift(transaction: TenantTransaction, input: ShiftInput): Promise<ShiftView> {
    return transaction.shift.create({
      data: { ...input, organizationId: this.tenant.organizationId },
      select: SHIFT_VIEW,
    });
  }

  async updateShift(
    transaction: TenantTransaction,
    id: string,
    input: ShiftInput,
  ): Promise<ShiftView | null> {
    const { count } = isUuid(id)
      ? await transaction.shift.updateMany({ where: { id, ...IN_USE }, data: input })
      : { count: 0 };

    return count > 0
      ? transaction.shift.findUniqueOrThrow({ where: { id }, select: SHIFT_VIEW })
      : null;
  }

  /** The name it had, or null. Its rents stay, unread, for the bookings that used it. */
  async archiveShift(transaction: TenantTransaction, id: string, at: Date): Promise<string | null> {
    const shift = isUuid(id)
      ? await transaction.shift.findFirst({ where: { id, ...IN_USE }, select: { name: true } })
      : null;

    if (shift) {
      await transaction.shift.updateMany({ where: { id }, data: { archivedAt: at } });
    }

    return shift?.name ?? null;
  }

  private async link(
    transaction: TenantTransaction,
    hallId: string,
    { partIds, rents }: HallInput,
  ): Promise<void> {
    const { organizationId } = this.tenant;

    if (partIds.length > 0) {
      await transaction.hallPart.createManyAndReturn({
        data: partIds.map((partId) => ({ hallId, partId, organizationId })),
      });
    }

    if (rents.length > 0) {
      await transaction.hallRent.createManyAndReturn({
        data: rents.map((rent) => ({ ...rent, hallId, organizationId })),
      });
    }
  }

  private async hallIn(transaction: TenantTransaction, id: string): Promise<HallView> {
    return toHall(await transaction.hall.findUniqueOrThrow({ where: { id }, select: HALL_VIEW }));
  }
}
