import { organizationRoleSchema, toCurrencyCode } from '@mela/contracts';
import type {
  ListPlatformEventsQuery,
  ListPlatformOrganizationsQuery,
  PlatformEvent,
  PlatformEventList,
  PlatformOrganization,
  PlatformOrganizationDetail,
  PlatformOrganizationList,
} from '@mela/contracts';
import { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { keysetPage, NEWEST_FIRST, seekPage, TOTAL_CAP, withSeek } from '#core/http/keyset.js';
import { everyWord } from '#core/http/pagination.js';

import { payoutStatus } from '../../payments/index.js';

import {
  COUNTED,
  FEE,
  GROSS,
  salesByCurrency,
  toSales,
  type CurrencySalesRow,
} from './platform-sales.js';

const ORGANIZATION_EVENTS = 50;
const ORGANIZATION_SEARCH = ['name', 'slug'] as const;
const EVENT_SEARCH = ['name', 'slug', 'city', 'venueName'] as const;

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

/**
 * Who sells on Mela, and what they have on sale. Staff search these across every
 * organisation, so nothing here is tenant-scoped; the writes that suspend an organisation or take
 * an event down belong to the modules that own those tables (doc 14, decision 271).
 */
@Injectable()
export class PlatformOrganizationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listOrganizations(
    query: ListPlatformOrganizationsQuery,
  ): Promise<PlatformOrganizationList> {
    const where: Prisma.OrganizationWhereInput = {
      ...(query.status === 'suspended' && { suspendedAt: { not: null } }),
      ...(query.status === 'active' && { suspendedAt: null }),
      AND: everyWord(query.q, ORGANIZATION_SEARCH),
    };
    const seek = seekPage(query, NEWEST_FIRST);
    const [rows, counted] = await Promise.all([
      this.prisma.organization.findMany({
        where: withSeek(where, seek),
        orderBy: { id: 'desc' },
        skip: seek.skip,
        take: seek.take,
        select: ORGANIZATION_SELECT,
      }),
      this.prisma.organization.count({ where, take: TOTAL_CAP + 1 }),
    ]);

    return keysetPage(await this.withSales(rows), rows, counted, query, NEWEST_FIRST);
  }

  async findOrganization(
    id: string,
  ): Promise<Omit<PlatformOrganizationDetail, 'notes' | 'history'> | null> {
    const row = await this.prisma.organization.findUnique({
      where: { id },
      select: {
        ...ORGANIZATION_SELECT,
        vatNumber: true,
        currency: true,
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
      organization: {
        ...organization,
        vatNumber: row.vatNumber,
        currency: toCurrencyCode(row.currency),
      },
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
        : await this.prisma.$queryRaw<CurrencySalesRow[]>`
          SELECT o.organization_id::text AS key, o.currency, count(*) AS orders,
            sum(${GROSS}) AS gross, sum(${FEE}) AS fee
          FROM "order" o
          WHERE ${COUNTED} AND o.organization_id IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})
          GROUP BY o.organization_id, o.currency
          ORDER BY count(*) DESC, o.currency`;

    return rows.map((row) => {
      const owner = row.members[0]?.user ?? null;
      const { orders, gross, platformFee } = salesByCurrency(
        sales.filter(({ key }) => key === row.id),
      );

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
      ...(query.listed && { isListed: query.listed === 'yes' }),
      AND: everyWord(query.q, EVENT_SEARCH),
    };
    const seek = seekPage(query, NEWEST_FIRST);
    const [rows, counted] = await Promise.all([
      this.prisma.event.findMany({
        where: withSeek(where, seek),
        orderBy: { id: 'desc' },
        skip: seek.skip,
        take: seek.take,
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
          currency: true,
          createdAt: true,
          organization: { select: { name: true } },
          occurrences: { take: 1, orderBy: { startsAt: 'asc' }, select: { startsAt: true } },
        },
      }),
      this.prisma.event.count({ where, take: TOTAL_CAP + 1 }),
    ]);
    const ids = rows.map(({ id }) => id);
    const sales =
      ids.length === 0
        ? []
        : await this.prisma.$queryRaw<CurrencySalesRow[]>`
          SELECT o.event_id::text AS key, o.currency, count(*) AS orders,
            sum(${GROSS}) AS gross, sum(${FEE}) AS fee
          FROM "order" o
          WHERE ${COUNTED} AND o.event_id IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})
          GROUP BY o.event_id, o.currency`;
    const byId = new Map(sales.map((row) => [row.key, row]));

    return keysetPage(
      rows.map((row): PlatformEvent => {
        // One event sells in one currency (decision 430), so its total is one amount.
        const { orders, gross } = toSales(byId.get(row.id), toCurrencyCode(row.currency));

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
      rows,
      counted,
      query,
      NEWEST_FIRST,
    );
  }
}
