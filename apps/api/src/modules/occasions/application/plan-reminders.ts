import { dateInNepal } from '@mela/i18n';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { writeBuyerPushOnce } from '../../notifications/index.js';

import { WEEK_DAYS } from './occasion-reach.js';
/** Members told a run, by id, so a Valley of families is read a page at a time. */
const MEMBERS_PER_PAGE = 500;

/** A member with a task falling due today or a week from today. */
type DueMember = { memberId: string; occasionId: string };

/**
 * The plan's morning reminder (decision 1116, K1.5's push): a member is pushed on a day one of
 * their tasks falls due, or falls due a week later, counting what is due in the week; so a task is
 * heard of twice, a week before and on its day, rather than every morning it waits. A task given to
 * nobody is the host's. Only functions still planning, and nothing texted (decision 1110). Each is
 * written once a member and a day, so a run again the same morning pushes nobody twice.
 */
@Injectable()
export class PlanReminders {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  async writeDue(): Promise<number> {
    const today = dateInNepal(this.clock.now());
    let after = '00000000-0000-0000-0000-000000000000';
    let written = 0;
    let page: DueMember[] = [];

    do {
      page = await this.dueMembers(today, after);

      for (const { memberId, occasionId } of page) {
        await this.prisma.$transaction((transaction) =>
          writeBuyerPushOnce(transaction, `plan-due:${memberId}:${today}`, {
            kind: 'PLAN_DUE',
            occasionId,
            memberId,
          }),
        );
      }

      written += page.length;
      after = page.at(-1)?.memberId ?? after;
    } while (page.length === MEMBERS_PER_PAGE);

    return written;
  }

  /**
   * Live members whose open tasks fall due today or in a week, by id after `after`. Read across
   * functions with the raw client, as no family's proof is in hand: nothing here names a person.
   */
  private dueMembers(today: string, after: string): Promise<DueMember[]> {
    return this.prisma.$queryRaw<DueMember[]>`
      SELECT m."id" AS "memberId", m."occasion_id" AS "occasionId"
      FROM "plan_task" t
      JOIN "occasion" o ON o."id" = t."occasion_id" AND o."status" = 'PLANNING'
      JOIN "occasion_member" m ON m."occasion_id" = t."occasion_id" AND m."removed_at" IS NULL
        AND (t."assignee_id" = m."id" OR (t."assignee_id" IS NULL AND m."role" = 'HOST'))
      WHERE t."done_at" IS NULL AND m."id" > ${after}::uuid
        AND COALESCE(t."due_on", o."date" - t."days_before") IN
          (${today}::date, ${today}::date + ${WEEK_DAYS}::int)
      GROUP BY m."id", m."occasion_id"
      ORDER BY m."id"
      LIMIT ${MEMBERS_PER_PAGE}`;
  }
}
