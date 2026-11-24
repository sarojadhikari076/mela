import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';

import type { ScheduledInstalment } from '../domain/instalment-dues.js';
import type { Instalment } from '../domain/instalment-schedule.js';

import { toDay } from './bookings.repository.js';

const fromDay = (day: Date) => day.toISOString().slice(0, 10);

const SELECT = {
  id: true,
  bookingId: true,
  stage: true,
  sequence: true,
  dueOn: true,
  payer: true,
  amountMinor: true,
} as const;

type Row = {
  id: string;
  bookingId: string;
  stage: ScheduledInstalment['stage'];
  sequence: number;
  dueOn: Date;
  payer: string;
  amountMinor: number;
};

const scheduled = ({ dueOn, ...row }: Row) => ({ ...row, dueOn: fromDay(dueOn) });

/** A booking with something due, and its whole schedule, as Postgres returns it. */
type OwingRow = Omit<OwingBooking, 'date'> & { date: Date | null };

/** A booking with something due, and its whole schedule. */
export type OwingBooking = {
  bookingId: string;
  familyName: string;
  date: string;
  instalments: ScheduledInstalment[];
};

/**
 * `booking_instalment`, owned by the bookings module (decision 722): a booking's schedule, replaced
 * whole when the family agrees a new one. The reminder sweep reads across every venue with the
 * plain client, and only ids and amounts, each booking then handled in its venue's own context;
 * money owing reads with it too, scoped to the venue in its SQL (decision 1078).
 */
@Injectable()
export class InstalmentsRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly root: PrismaService,
    private readonly tenant: TenantContext,
  ) {}

  async replace(
    transaction: TenantTransaction,
    bookingId: string,
    instalments: Instalment[],
  ): Promise<void> {
    await transaction.bookingInstalment.deleteMany({ where: { bookingId } });

    if (instalments.length > 0) {
      await transaction.bookingInstalment.createManyAndReturn({
        data: instalments.map(({ dueOn, ...instalment }) => ({
          ...instalment,
          organizationId: this.tenant.organizationId,
          bookingId,
          dueOn: toDay(dueOn),
        })),
        select: { id: true },
      });
    }
  }

  async ofBooking(
    bookingId: string,
    transaction?: TenantTransaction,
  ): Promise<ScheduledInstalment[]> {
    const rows = await (transaction ?? this.prisma.client).bookingInstalment.findMany({
      where: { bookingId },
      orderBy: [{ sequence: 'asc' }, { id: 'asc' }],
      select: SELECT,
    });

    return rows.map(scheduled);
  }

  /**
   * This venue's bookings that still stand, still owe on their schedule, and have an instalment due
   * on or before the day, each with its whole schedule, so payments go against all of it. Payments
   * fill a schedule in order (`instalmentDues`), so a booking whose confirmed payments cover it owes
   * nothing on any instalment and is left in the database (decision 1078): years of settled
   * weddings no longer come back with every money-due page, forward book and morning push. One
   * statement, scoped to the venue by hand, as the tenant client takes no raw SQL.
   */
  async owingBy(day: string): Promise<OwingBooking[]> {
    const rows = await this.root.$queryRaw<OwingRow[]>`
      SELECT b.id AS "bookingId", b.family_name AS "familyName", b.date,
        json_agg(json_build_object(
          'id', i.id, 'bookingId', i.booking_id, 'stage', i.stage, 'sequence', i.sequence,
          'dueOn', i.due_on, 'payer', i.payer, 'amountMinor', i.amount_minor
        ) ORDER BY i.sequence, i.id) AS instalments
      FROM booking b
      JOIN booking_instalment i ON i.booking_id = b.id AND i.organization_id = b.organization_id
      WHERE b.organization_id = ${this.tenant.organizationId}::uuid
        AND b.status IN ('HELD', 'CONFIRMED', 'COMPLETED')
      GROUP BY b.id
      HAVING min(i.due_on) <= ${day}::date
        AND sum(i.amount_minor) > (
          SELECT coalesce(sum(p.amount_minor), 0) FROM booking_payment p
          WHERE p.booking_id = b.id AND p.status = 'CONFIRMED'
        )
      ORDER BY b.date, b.id`;

    return rows.map(({ date, ...row }) => ({ ...row, date: date ? fromDay(date) : '' }));
  }

  /**
   * Every venue's bookings still standing, with a number, and an instalment due between two days,
   * both included, for the reminders. Ids only: each is then read in its venue's own context.
   */
  async bookingsDueBetween(
    from: string,
    to: string,
  ): Promise<{ organizationId: string; bookingId: string }[]> {
    return this.root.bookingInstalment.findMany({
      where: {
        dueOn: { gte: toDay(from), lte: toDay(to) },
        booking: { status: { in: ['HELD', 'CONFIRMED'] }, familyPhone: { not: null } },
      },
      distinct: ['bookingId'],
      select: { organizationId: true, bookingId: true },
    });
  }
}
