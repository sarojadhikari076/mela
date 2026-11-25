import { FAMILY_BOOKING_STATUSES } from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

/** The week ahead a plan's reminder counts (decision 1116). */
export const WEEK_DAYS = 7;

/** A member a push goes to: the number its accounts proved, the function's name, tasks due. */
export type MemberToTell = { phone: string; title: string; due: number };

/**
 * Whether a number belongs to any function, as host or co-host, read afresh from the live member
 * rows (K1.2, decisions 922 and 923). Other modules ask it where they asked `FamilyReach` for a
 * booking: a buyer account's mobile opens a family session, and a code may be texted to it. Only
 * functions no palace booking stands behind count: a booking's mirror holds a number the venue
 * typed, which `FamilyReach` alone may let Mela text (decisions 738 and 1113).
 */
@Injectable()
export class OccasionReach {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  async reaches(phone: string): Promise<boolean> {
    const where = { phone, removedAt: null, occasion: { bookings: { none: {} } } };

    return (await this.prisma.occasionMember.count({ where, take: 1 })) > 0;
  }

  /**
   * The palace bookings' functions a number is live on, as host or co-host, whatever their state:
   * the family page's reach (decision 1118), which then asks `bookings` which still stand.
   */
  async onBookings(phone: string): Promise<string[]> {
    const rows = await this.prisma.occasionMember.findMany({
      where: { phone, removedAt: null, occasion: { bookings: { some: {} } } },
      select: { occasionId: true },
      orderBy: { occasionId: 'asc' },
    });

    return rows.map(({ occasionId }) => occasionId);
  }

  /** The live host's number of a function no venue booked, whom its guests' answers reach. */
  async hostOf(occasionId: string): Promise<string | null> {
    const host = await this.prisma.occasionMember.findFirst({
      where: { occasionId, role: 'HOST', removedAt: null, occasion: { bookings: { none: {} } } },
      select: { phone: true },
    });

    return host?.phone ?? null;
  }

  /**
   * A member still on a function still planning and open to them (decision 1118), as a push to
   * them needs it (1116): the number whose accounts hear it, the function's own name (empty for its
   * kind's), and how many of their open tasks fall due in the week from today in Nepal. A task
   * given to nobody is the host's.
   */
  async member(occasionId: string, memberId: string): Promise<MemberToTell | null> {
    const today = dateInNepal(this.clock.now());
    const [row] = await this.prisma.$queryRaw<MemberToTell[]>`
      SELECT m."phone", o."title", count(t."id")::int AS "due"
      FROM "occasion_member" m
      JOIN "occasion" o ON o."id" = m."occasion_id" AND o."status" = 'PLANNING'
      LEFT JOIN "plan_task" t ON t."occasion_id" = m."occasion_id" AND t."done_at" IS NULL
        AND (t."assignee_id" = m."id" OR (t."assignee_id" IS NULL AND m."role" = 'HOST'))
        AND COALESCE(t."due_on", o."date" - t."days_before")
          BETWEEN ${today}::date AND ${today}::date + ${WEEK_DAYS}::int
      WHERE m."id" = ${memberId}::uuid AND m."occasion_id" = ${occasionId}::uuid
        AND m."removed_at" IS NULL
        AND (NOT EXISTS (SELECT 1 FROM "booking" b WHERE b."occasion_id" = o."id")
          OR EXISTS (SELECT 1 FROM "booking" b WHERE b."occasion_id" = o."id"
            AND b."status"::text = ANY(${[...FAMILY_BOOKING_STATUSES]}::text[])))
      GROUP BY m."phone", o."title"`;

    return row ?? null;
  }
}
