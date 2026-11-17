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
 * plain client, and only ids and amounts, each booking then handled in its venue's own context.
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
   * This venue's bookings that still stand and have an instalment due on or before the day, each
   * with its whole schedule, so payments go against all of it.
   */
  async owingBy(day: string): Promise<OwingBooking[]> {
    const bookings = await this.prisma.client.booking.findMany({
      where: {
        status: { in: ['HELD', 'CONFIRMED', 'COMPLETED'] },
        instalments: { some: { dueOn: { lte: toDay(day) } } },
      },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        familyName: true,
        date: true,
        instalments: { orderBy: [{ sequence: 'asc' }, { id: 'asc' }], select: SELECT },
      },
    });

    return bookings.map(({ id, familyName, date, instalments }) => ({
      bookingId: id,
      familyName,
      date: date ? fromDay(date) : '',
      instalments: instalments.map(scheduled),
    }));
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
