import { Injectable } from '@nestjs/common';
import {
  organizationRoleSchema,
  SIGN_IN_METHODS,
  type ListPlatformEventsQuery,
  type ListPlatformOrdersQuery,
  type ListPlatformOrganizationsQuery,
  type ListPlatformUsersQuery,
  type PlatformEvent,
  type PlatformEventList,
  type PlatformOrderList,
  type PlatformOrganization,
  type PlatformOrganizationDetail,
  type PlatformOrganizationList,
  type PlatformOverview,
  type PlatformUser,
  type PlatformUserDetail,
  type PlatformUserList,
} from '@ticketpulse/contracts';
import { Prisma } from '@ticketpulse/db';
import { inCurrency } from '@ticketpulse/pricing';

import { PrismaService } from '#core/database/prisma.service.js';
import { everyWord, pageWindow, toPage } from '#core/http/pagination.js';

import { payoutStatus } from '../../payments/index.js';

/** Only GBP is sold today (SUPPORTED_CURRENCIES), so platform totals are in pounds. */
const CURRENCY = 'GBP';
const DAY_MS = 86_400_000;
const TREND_DAYS = 30;
const TOP_ORGANIZATIONS = 5;
const ORGANIZATION_EVENTS = 50;

/** As the organiser's own totals count them: no refunds, cancellations or guests. */
const COUNTED = Prisma.sql`o.kind = 'SALE' AND o.status IN ('PAID', 'PARTIALLY_REFUNDED')`;
const GROSS = Prisma.sql`(o.total_minor - o.refunded_minor)`;
const FEE = Prisma.sql`(o.platform_fee_minor - o.platform_fee_refunded_minor)`;

const inPounds = inCurrency(CURRENCY);

/** A SQL `SUM` over no rows is null, and the console shows that as nothing taken rather than a gap. */
const money = (amountMinor: number | bigint | null) => inPounds(amountMinor ?? 0);

type SalesRow = { key: string; orders: bigint; gross: bigint | null; fee: bigint | null };
type Sales = {
  orders: number;
  gross: ReturnType<typeof money>;
  platformFee: ReturnType<typeof money>;
};

const NO_SALES: Sales = { orders: 0, gross: money(0), platformFee: money(0) };

function toSales(row: Omit<SalesRow, 'key'> | undefined): Sales {
  return row
    ? { orders: Number(row.orders), gross: money(row.gross), platformFee: money(row.fee) }
    : NO_SALES;
}

const ORGANIZATION_SEARCH = ['name', 'slug'] as const;
const EVENT_SEARCH = ['name', 'slug', 'city', 'venueName'] as const;
const USER_SEARCH = ['name', 'email'] as const;
const ORDER_SEARCH = ['code', 'email', 'firstName', 'lastName', 'paymentIntentId'] as const;

/** Better Auth's names for how someone signs in, as the console shows them. */
const METHOD_OF: Record<string, (typeof SIGN_IN_METHODS)[number]> = {
  credential: 'password',
  google: 'google',
  apple: 'apple',
};

/**
 * TicketPulse's back office reads across every organisation and every module's tables, as the
 * reporting read models will. It only reads: every change goes through the module that owns the
 * table. Doc 14, decision 271.
 */
@Injectable()
export class PlatformReadRepository {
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
        where: { status: 'PUBLISHED', discovery: 'PENDING', takenDownAt: null },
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

  async listOrganizations(
    query: ListPlatformOrganizationsQuery,
  ): Promise<PlatformOrganizationList> {
    const where: Prisma.OrganizationWhereInput = {
      ...(query.status === 'suspended' && { suspendedAt: { not: null } }),
      ...(query.status === 'active' && { suspendedAt: null }),
      AND: everyWord(query.q, ORGANIZATION_SEARCH),
    };
    const [rows, total] = await Promise.all([
      this.prisma.organization.findMany({
        where,
        orderBy: { id: 'desc' },
        ...pageWindow(query),
        select: ORGANIZATION_SELECT,
      }),
      this.prisma.organization.count({ where }),
    ]);

    return toPage(await this.withSales(rows), total, query);
  }

  async findOrganization(
    id: string,
  ): Promise<Omit<PlatformOrganizationDetail, 'notes' | 'history'> | null> {
    const row = await this.prisma.organization.findUnique({
      where: { id },
      select: {
        ...ORGANIZATION_SELECT,
        vatNumber: true,
        members: {
          orderBy: { createdAt: 'asc' },
          select: {
            role: true,
            createdAt: true,
            user: { select: { id: true, name: true, email: true, twoFactorEnabled: true } },
          },
        },
      },
    });

    if (!row) {
      return null;
    }

    const [organization] = await this.withSales([row]);

    if (!organization) {
      return null;
    }

    const events = await this.listEvents({
      page: 1,
      pageSize: ORGANIZATION_EVENTS,
      organizationId: id,
    });

    return {
      organization: { ...organization, vatNumber: row.vatNumber },
      members: row.members.map(({ role, createdAt, user }) => ({
        userId: user.id,
        name: user.name,
        email: user.email,
        twoFactorEnabled: user.twoFactorEnabled,
        role: organizationRoleSchema.parse(role),
        joinedAt: createdAt.toISOString(),
      })),
      events: events.items,
    };
  }

  private async withSales(rows: OrganizationRow[]): Promise<PlatformOrganization[]> {
    const ids = rows.map(({ id }) => id);
    const sales =
      ids.length === 0
        ? []
        : await this.prisma.$queryRaw<SalesRow[]>`
          SELECT o.organization_id::text AS key, count(*) AS orders,
            sum(${GROSS}) AS gross, sum(${FEE}) AS fee
          FROM "order" o
          WHERE ${COUNTED} AND o.organization_id IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})
          GROUP BY o.organization_id`;
    const byId = new Map(sales.map((row) => [row.key, row]));

    return rows.map((row) => {
      const owner = row.members[0]?.user ?? null;
      const { orders, gross, platformFee } = toSales(byId.get(row.id));

      return {
        id: row.id,
        name: row.name,
        slug: row.slug,
        createdAt: row.createdAt.toISOString(),
        suspendedAt: row.suspendedAt?.toISOString() ?? null,
        suspendedReason: row.suspendedReason,
        ownerName: owner?.name ?? null,
        ownerEmail: owner?.email ?? null,
        memberCount: row._count.members,
        eventCount: row._count.events,
        publishedEventCount: row.events.length,
        payouts: payoutStatus(row.paymentAccount),
        orders,
        gross,
        platformFee,
      };
    });
  }

  async listEvents(query: ListPlatformEventsQuery): Promise<PlatformEventList> {
    const where: Prisma.EventWhereInput = {
      ...(query.discovery && { discovery: query.discovery }),
      ...(query.status && { status: query.status }),
      ...(query.organizationId && { organizationId: query.organizationId }),
      ...(query.takenDown && { takenDownAt: { not: null } }),
      AND: everyWord(query.q, EVENT_SEARCH),
    };
    const [rows, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        orderBy: { id: 'desc' },
        ...pageWindow(query),
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          discovery: true,
          takenDownAt: true,
          takedownReason: true,
          organizationId: true,
          venueName: true,
          city: true,
          createdAt: true,
          organization: { select: { name: true } },
          occurrences: { take: 1, orderBy: { startsAt: 'asc' }, select: { startsAt: true } },
        },
      }),
      this.prisma.event.count({ where }),
    ]);
    const ids = rows.map(({ id }) => id);
    const sales =
      ids.length === 0
        ? []
        : await this.prisma.$queryRaw<SalesRow[]>`
          SELECT o.event_id::text AS key, count(*) AS orders,
            sum(${GROSS}) AS gross, sum(${FEE}) AS fee
          FROM "order" o
          WHERE ${COUNTED} AND o.event_id IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})
          GROUP BY o.event_id`;
    const byId = new Map(sales.map((row) => [row.key, row]));

    return toPage(
      rows.map((row): PlatformEvent => {
        const { orders, gross } = toSales(byId.get(row.id));

        return {
          id: row.id,
          name: row.name,
          slug: row.slug,
          status: row.status,
          discovery: row.discovery,
          takenDownAt: row.takenDownAt?.toISOString() ?? null,
          takedownReason: row.takedownReason,
          organizationId: row.organizationId,
          organizationName: row.organization.name,
          venueName: row.venueName,
          city: row.city,
          startsAt: (row.occurrences[0]?.startsAt ?? row.createdAt).toISOString(),
          createdAt: row.createdAt.toISOString(),
          orders,
          gross,
        };
      }),
      total,
      query,
    );
  }

  async listUsers(query: ListPlatformUsersQuery): Promise<PlatformUserList> {
    const where: Prisma.UserWhereInput = {
      ...(query.filter === 'staff' && { platformRole: { not: null } }),
      ...(query.filter === 'disabled' && { disabledAt: { not: null } }),
      ...(query.filter === 'no-organization' && { memberships: { none: {} } }),
      AND: everyWord(query.q, USER_SEARCH),
    };
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { id: 'desc' },
        ...pageWindow(query),
        select: USER_SELECT,
      }),
      this.prisma.user.count({ where }),
    ]);

    return toPage(rows.map(toUser), total, query);
  }

  async findUser(id: string, now: Date): Promise<Omit<PlatformUserDetail, 'history'> | null> {
    const row = await this.prisma.user.findUnique({
      where: { id },
      select: {
        ...USER_SELECT,
        memberships: {
          orderBy: { createdAt: 'asc' },
          select: {
            role: true,
            createdAt: true,
            organization: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!row) {
      return null;
    }

    return {
      user: toUser(row),
      activeSessions: await this.prisma.session.count({
        where: { userId: id, expiresAt: { gt: now } },
      }),
      memberships: row.memberships.map(({ role, createdAt, organization }) => ({
        organizationId: organization.id,
        organizationName: organization.name,
        role: organizationRoleSchema.parse(role),
        joinedAt: createdAt.toISOString(),
      })),
    };
  }

  /** Support's lookup by code, email, name or Stripe payment, across every organisation. */
  async listOrders(query: ListPlatformOrdersQuery): Promise<PlatformOrderList> {
    const where: Prisma.OrderWhereInput = {
      ...(query.status && { status: query.status }),
      AND: everyWord(query.q, ORDER_SEARCH),
    };
    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { id: 'desc' },
        ...pageWindow(query),
        select: {
          id: true,
          code: true,
          status: true,
          kind: true,
          firstName: true,
          lastName: true,
          email: true,
          totalMinor: true,
          platformFeeMinor: true,
          paidAt: true,
          paymentIntentId: true,
          organizationId: true,
          eventId: true,
          items: { select: { quantity: true } },
          event: { select: { name: true, slug: true, organization: { select: { name: true } } } },
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    return toPage(
      rows.map((row) => ({
        id: row.id,
        code: row.code,
        status: row.status,
        kind: row.kind,
        buyerName: `${row.firstName} ${row.lastName}`.trim(),
        buyerEmail: row.email,
        total: money(row.totalMinor),
        platformFee: money(row.platformFeeMinor),
        itemCount: row.items.reduce((sum, { quantity }) => sum + quantity, 0),
        organizationId: row.organizationId,
        organizationName: row.event.organization.name,
        eventId: row.eventId,
        eventName: row.event.name,
        eventSlug: row.event.slug,
        paidAt: row.paidAt.toISOString(),
        stripePaymentIntentId: row.paymentIntentId,
      })),
      total,
      query,
    );
  }

  /** What an action's log entry calls its target, and whether it's there. */
  async labelOfUser(id: string) {
    return this.prisma.user.findUnique({ where: { id }, select: { name: true, email: true } });
  }
}

const ORGANIZATION_SELECT = {
  id: true,
  name: true,
  slug: true,
  createdAt: true,
  suspendedAt: true,
  suspendedReason: true,
  paymentAccount: { select: { chargesEnabled: true, payoutsEnabled: true, detailsDue: true } },
  members: {
    where: { role: 'owner' },
    take: 1,
    orderBy: { createdAt: 'asc' },
    select: { user: { select: { name: true, email: true } } },
  },
  events: { where: { status: 'PUBLISHED' }, select: { id: true } },
  _count: { select: { members: true, events: true } },
} satisfies Prisma.OrganizationSelect;

type OrganizationRow = Prisma.OrganizationGetPayload<{ select: typeof ORGANIZATION_SELECT }>;

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
  platformRole: true,
  disabledAt: true,
  disabledReason: true,
  twoFactorEnabled: true,
  accounts: { select: { providerId: true } },
  sessions: { take: 1, orderBy: { createdAt: 'desc' }, select: { createdAt: true } },
  _count: { select: { memberships: true } },
} satisfies Prisma.UserSelect;

function toUser(row: Prisma.UserGetPayload<{ select: typeof USER_SELECT }>): PlatformUser {
  const methods = new Set(
    row.accounts.flatMap(({ providerId }) => {
      const method = METHOD_OF[providerId];

      return method ? [method] : [];
    }),
  );

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.createdAt.toISOString(),
    platformRole: row.platformRole,
    disabledAt: row.disabledAt?.toISOString() ?? null,
    disabledReason: row.disabledReason,
    twoFactorEnabled: row.twoFactorEnabled,
    signInMethods: SIGN_IN_METHODS.filter((method) => methods.has(method)),
    organizations: row._count.memberships,
    lastSignInAt: row.sessions[0]?.createdAt.toISOString() ?? null,
  };
}

/** A calendar day in London, as organisers and the finance team count them. */
function londonDate(at: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}
