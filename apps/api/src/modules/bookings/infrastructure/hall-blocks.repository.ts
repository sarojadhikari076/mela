import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';
import type { TenantTransaction } from '#core/tenancy/tenant-prisma.service.js';

/**
 * Where a venue is, for turning a day and a shift into instants. Every palace in P1 is in Nepal,
 * which keeps no daylight saving, so a local minute is always the same instant (decision 693).
 */
const VENUE_TIME_ZONE = 'Asia/Kathmandu';

/** The exclusion constraint that refuses a second booking of one physical hall at one time. */
export const NO_OVERLAP_CONSTRAINT = 'hall_block_no_overlap';

/** A hall for a shift on a day, as the blocks need it: the physical halls and the local minutes. */
export type Placement = {
  partIds: readonly string[];
  date: string;
  startMinute: number;
  endMinute: number;
};

/**
 * The rows that keep a booking's halls (decision 691): one per physical hall, for the shift's time
 * as a `tstzrange`, which Prisma can't model, so everything here is SQL. The database refuses an
 * overlap with `hall_block_no_overlap` while a block is unreleased; nothing here checks first,
 * because a check can be raced and the constraint can't.
 */
@Injectable()
export class HallBlocksRepository {
  constructor(private readonly tenant: TenantContext) {}

  /** Throws the database's exclusion error when any part is taken at that time. */
  async block(
    transaction: TenantTransaction,
    bookingId: string,
    { partIds, date, startMinute, endMinute }: Placement,
  ): Promise<void> {
    const organizationId = this.tenant.organizationId;

    await transaction.$executeRaw`
      INSERT INTO hall_block (id, organization_id, booking_id, hall_id, during)
      SELECT gen_random_uuid(), ${organizationId}::uuid, ${bookingId}::uuid, part,
             tstzrange(
               (${date}::date + make_interval(mins => ${startMinute}::int)) AT TIME ZONE ${VENUE_TIME_ZONE},
               (${date}::date + make_interval(mins => ${endMinute}::int)) AT TIME ZONE ${VENUE_TIME_ZONE},
               '[)')
      FROM unnest(${[...partIds]}::uuid[]) AS part`;
  }

  /** Releases a booking's blocks; how many there were. */
  async release(transaction: TenantTransaction, bookingId: string, at: Date): Promise<number> {
    return transaction.$executeRaw`
      UPDATE hall_block SET released_at = ${at}
      WHERE organization_id = ${this.tenant.organizationId}::uuid
        AND booking_id = ${bookingId}::uuid
        AND released_at IS NULL`;
  }

  /** Whether no unreleased block stands in any of these halls at that time. */
  async isFree(
    transaction: TenantTransaction,
    { partIds, date, startMinute, endMinute }: Placement,
  ): Promise<boolean> {
    const [row] = await transaction.$queryRaw<{ taken: boolean }[]>`
      SELECT EXISTS (
        SELECT 1 FROM hall_block
        WHERE organization_id = ${this.tenant.organizationId}::uuid
          AND released_at IS NULL
          AND hall_id = ANY(${[...partIds]}::uuid[])
          AND during && tstzrange(
            (${date}::date + make_interval(mins => ${startMinute}::int)) AT TIME ZONE ${VENUE_TIME_ZONE},
            (${date}::date + make_interval(mins => ${endMinute}::int)) AT TIME ZONE ${VENUE_TIME_ZONE},
            '[)')
      ) AS taken`;

    return row?.taken === false;
  }

  /**
   * The holds past their time that stand in these halls at that time, which a new hold may release
   * before it blocks, so a sweeper that is behind never refuses a family a free hall.
   */
  async lapsedIn(
    transaction: TenantTransaction,
    { partIds, date, startMinute, endMinute }: Placement,
    now: Date,
  ): Promise<string[]> {
    const rows = await transaction.$queryRaw<{ id: string }[]>`
      SELECT DISTINCT booking.id FROM hall_block
      JOIN booking ON booking.id = hall_block.booking_id
      WHERE hall_block.organization_id = ${this.tenant.organizationId}::uuid
        AND hall_block.released_at IS NULL
        AND hall_block.hall_id = ANY(${[...partIds]}::uuid[])
        AND hall_block.during && tstzrange(
          (${date}::date + make_interval(mins => ${startMinute}::int)) AT TIME ZONE ${VENUE_TIME_ZONE},
          (${date}::date + make_interval(mins => ${endMinute}::int)) AT TIME ZONE ${VENUE_TIME_ZONE},
          '[)')
        AND booking.status = 'HELD' AND booking.held_until <= ${now}
      ORDER BY booking.id`;

    return rows.map(({ id }) => id);
  }
}
