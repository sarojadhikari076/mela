import type { SaaitDate, SaaitKind } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

const SAAIT_DATE = {
  id: true,
  kind: true,
  date: true,
  bsYear: true,
  bsMonth: true,
  bsDay: true,
} as const;

type SaaitDateRow = Prisma.SaaitDateGetPayload<{ select: typeof SAAIT_DATE }>;

export type NewSaaitDate = {
  kind: SaaitKind;
  /** The AD day it falls on, `YYYY-MM-DD`. */
  date: string;
  bsYear: number;
  bsMonth: number;
  bsDay: number;
};

/** A `date` column comes back as UTC midnight of that day, so its ISO date is the day itself. */
const dayOf = (date: Date) => date.toISOString().slice(0, 10);

function toSaaitDate({ bsYear, bsMonth, bsDay, date, ...row }: SaaitDateRow): SaaitDate {
  return { ...row, year: bsYear, month: bsMonth, day: bsDay, date: dayOf(date) };
}

/**
 * Saait dates, Mela's reference data a Bikram Sambat year at a time (decisions 665 and 676). Read
 * by the console now and by every venue's calendar next. Writes take the caller's transaction, so
 * a change and its platform log entry succeed or fail together.
 */
@Injectable()
export class SaaitDatesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** A year's days in date order, a day's kinds side by side. */
  async year(bsYear: number): Promise<SaaitDate[]> {
    const rows = await this.prisma.saaitDate.findMany({
      where: { bsYear },
      select: SAAIT_DATE,
      orderBy: [{ date: 'asc' }, { kind: 'asc' }],
    });

    return rows.map(toSaaitDate);
  }

  /** Every saait day and kind from `from` to `to`, both `YYYY-MM-DD` and included, in order. */
  async between(from: string, to: string): Promise<{ date: string; kind: SaaitKind }[]> {
    const rows = await this.prisma.saaitDate.findMany({
      where: { date: { gte: new Date(`${from}T00:00:00Z`), lte: new Date(`${to}T00:00:00Z`) } },
      select: { date: true, kind: true },
      orderBy: [{ date: 'asc' }, { kind: 'asc' }],
    });

    return rows.map(({ date, kind }) => ({ date: dayOf(date), kind }));
  }

  /** Every year with at least one date, oldest first. */
  async years(): Promise<number[]> {
    const rows = await this.prisma.saaitDate.findMany({
      distinct: ['bsYear'],
      select: { bsYear: true },
      orderBy: { bsYear: 'asc' },
    });

    return rows.map(({ bsYear }) => bsYear);
  }

  /** Adds the days not already listed for their kind, and says how many that was. */
  async add(transaction: Prisma.TransactionClient, dates: NewSaaitDate[]): Promise<number> {
    const { count } = await transaction.saaitDate.createMany({
      data: dates.map(({ date, ...row }) => ({ ...row, date: new Date(`${date}T00:00:00Z`) })),
      skipDuplicates: true,
    });

    return count;
  }

  /** Takes one day and kind off the list. Null when there was no such date. */
  async remove(transaction: Prisma.TransactionClient, id: string): Promise<SaaitDate | null> {
    // Read under a row lock, so two staff removing the same day can't both log it.
    const [row] = await transaction.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "saait_date" WHERE "id" = ${id}::uuid FOR UPDATE`;

    if (!row) {
      return null;
    }

    return toSaaitDate(await transaction.saaitDate.delete({ where: { id }, select: SAAIT_DATE }));
  }
}
