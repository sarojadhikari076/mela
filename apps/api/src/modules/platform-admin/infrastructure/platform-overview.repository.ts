import { Injectable } from '@nestjs/common';
import type { PlatformOverview } from '@ticketpulse/contracts';

import { PrismaService } from '#core/database/prisma.service.js';

import {
  COUNTED,
  DAY_MS,
  FEE,
  GROSS,
  londonDate,
  money,
  toSales,
  TOP_ORGANIZATIONS,
  TREND_DAYS,
  type SalesRow,
} from './platform-sales.js';

/**
 * The figures on the console's front page: what buyers paid, our fees and orders over 30 days
 * against the 30 before, the daily trend, the organisations selling most, and what needs someone's
 * attention. All raw SQL across every organisation, because no tenant owns these numbers.
 */
@Injectable()
export class PlatformOverviewRepository {
  constructor(private readonly prisma: PrismaService) {}

  async overview(now: Date): Promise<Omit<PlatformOverview, 'attention'>> {
    const last30 = new Date(now.getTime() - TREND_DAYS * DAY_MS);
    const previous30 = new Date(now.getTime() - 2 * TREND_DAYS * DAY_MS);

    const [counts, windows, trend, top] = await Promise.all([
      this.counts(now, last30),
      this.prisma.$queryRaw<SalesRow[]>`
        SELECT
          CASE WHEN o.paid_at >= ${last30} THEN 'last' WHEN o.paid_at >= ${previous30} THEN 'previous' ELSE 'older' END AS key,
          count(*) AS orders, sum(${GROSS}) AS gross, sum(${FEE}) AS fee
        FROM "order" o WHERE ${COUNTED}
        GROUP BY 1`,
      this.prisma.$queryRaw<SalesRow[]>`
        SELECT to_char(date_trunc('day', o.paid_at AT TIME ZONE 'Europe/London'), 'YYYY-MM-DD') AS key,
          count(*) AS orders, sum(${GROSS}) AS gross, sum(${FEE}) AS fee
        FROM "order" o WHERE ${COUNTED} AND o.paid_at >= ${last30}
        GROUP BY 1`,
      this.prisma.$queryRaw<(SalesRow & { name: string })[]>`
        SELECT o.organization_id AS key, org.name, count(*) AS orders,
          sum(${GROSS}) AS gross, sum(${FEE}) AS fee
        FROM "order" o JOIN organization org ON org.id = o.organization_id
        WHERE ${COUNTED} AND o.paid_at >= ${last30}
        GROUP BY o.organization_id, org.name
        ORDER BY gross DESC NULLS LAST
        LIMIT ${TOP_ORGANIZATIONS}`,
    ]);

    const byWindow = new Map(windows.map((row) => [row.key, row]));
    const allTime = windows.reduce(
      (sum, row) => ({
        orders: sum.orders + row.orders,
        gross: sum.gross + (row.gross ?? 0n),
        fee: sum.fee + (row.fee ?? 0n),
      }),
      { orders: 0n, gross: 0n, fee: 0n },
    );
    const byDay = new Map(trend.map((row) => [row.key, row]));

    return {
      counts,
      last30Days: toSales(byWindow.get('last')),
      previous30Days: toSales(byWindow.get('previous')),
      allTime: toSales(allTime),
      trend: Array.from({ length: TREND_DAYS }, (_, index) => {
        const date = londonDate(new Date(now.getTime() - (TREND_DAYS - 1 - index) * DAY_MS));

        return { date, ...toSales(byDay.get(date)) };
      }),
      topOrganizations: top.map(({ key, name, ...row }) => ({
        id: key,
        name,
        orders: Number(row.orders),
        gross: money(row.gross),
      })),
    };
  }

  private async counts(now: Date, since: Date): Promise<PlatformOverview['counts']> {
    const [
      organizations,
      activeOrganizations,
      suspendedOrganizations,
      users,
      newUsers,
      publishedEvents,
      upcomingEvents,
      ticketsIssued,
    ] = await Promise.all([
      this.prisma.organization.count(),
      this.prisma.$queryRaw<[{ count: bigint }]>`
        SELECT count(DISTINCT o.organization_id) AS count FROM "order" o
        WHERE ${COUNTED} AND o.paid_at >= ${since}`.then(([row]) => Number(row.count)),
      this.prisma.organization.count({ where: { suspendedAt: { not: null } } }),
      this.prisma.user.count(),
      this.prisma.user.count({ where: { createdAt: { gte: since } } }),
      this.prisma.event.count({ where: { status: 'PUBLISHED' } }),
      this.prisma.event.count({
        where: { status: 'PUBLISHED', occurrences: { some: { endsAt: { gt: now } } } },
      }),
      this.prisma.issuedTicket.count({ where: { status: 'VALID' } }),
    ]);

    return {
      organizations,
      activeOrganizations,
      suspendedOrganizations,
      users,
      newUsers,
      publishedEvents,
      upcomingEvents,
      ticketsIssued,
    };
  }

  /** How many of each thing wants a person, for the overview. */
  async attentionCounts() {
    const [discovery, payouts, urgentIssues, failedRefunds, outbox] = await Promise.all([
      this.prisma.event.count({
        // Only what an organiser has asked to be listed. Reviewing events nobody wants listed
        // would be work for nothing, and would put staff in front of private events.
        where: { status: 'PUBLISHED', isListed: true, discovery: 'PENDING', takenDownAt: null },
      }),
      this.prisma.paymentAccount.count({ where: { detailsDue: true } }),
      this.prisma.issue.count({
        where: { priority: 'URGENT', status: { in: ['OPEN', 'IN_PROGRESS'] } },
      }),
      this.prisma.refund.count({ where: { status: 'FAILED' } }),
      this.prisma.outboxEvent.count({ where: { publishedAt: null } }),
    ]);

    return { discovery, payouts, urgentIssues, failedRefunds, outbox };
  }
}
