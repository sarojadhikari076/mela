import {
  organizationRoleSchema,
  SIGN_IN_METHODS,
  toCurrencyCode,
  type ListPlatformOrdersQuery,
  type ListPlatformUsersQuery,
  type PlatformOrderList,
  type PlatformUser,
  type PlatformUserDetail,
  type PlatformUserList,
} from '@mela/contracts';
import { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { keysetPage, NEWEST_FIRST, seekPage, TOTAL_CAP, withSeek } from '#core/http/keyset.js';
import { everyWord } from '#core/http/pagination.js';

import { paymentSummaryOf } from '../../payments/index.js';

import { moneyIn } from './platform-sales.js';

const USER_SEARCH = ['name', 'email'] as const;
const ORDER_SEARCH = ['code', 'email', 'firstName', 'lastName', 'paymentReference'] as const;

/** Better Auth's names for how someone signs in, as the console shows them. */
const METHOD_OF: Record<string, (typeof SIGN_IN_METHODS)[number]> = {
  credential: 'password',
  google: 'google',
  apple: 'apple',
};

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

/**
 * How support finds a person: an account by name or email, or a buyer by their order code, email
 * or Stripe payment id, since a buyer has no account at all. Both search every organisation.
 */
@Injectable()
export class PlatformPeopleRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listUsers(query: ListPlatformUsersQuery): Promise<PlatformUserList> {
    const where: Prisma.UserWhereInput = {
      ...(query.filter === 'staff' && { platformRole: { not: null } }),
      ...(query.filter === 'disabled' && { disabledAt: { not: null } }),
      ...(query.filter === 'no-organization' && { memberships: { none: {} } }),
      AND: everyWord(query.q, USER_SEARCH),
    };
    const seek = seekPage(query, NEWEST_FIRST);
    const [rows, counted] = await Promise.all([
      this.prisma.user.findMany({
        where: withSeek(where, seek),
        orderBy: { id: 'desc' },
        skip: seek.skip,
        take: seek.take,
        select: USER_SELECT,
      }),
      this.prisma.user.count({ where, take: TOTAL_CAP + 1 }),
    ]);

    return keysetPage(rows.map(toUser), rows, counted, query, NEWEST_FIRST);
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
    const seek = seekPage(query, NEWEST_FIRST);
    const [rows, counted] = await Promise.all([
      this.prisma.order.findMany({
        where: withSeek(where, seek),
        orderBy: { id: 'desc' },
        skip: seek.skip,
        take: seek.take,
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
          currency: true,
          paidAt: true,
          paymentProvider: true,
          paymentReference: true,
          paymentAccountId: true,
          organizationId: true,
          eventId: true,
          items: { select: { quantity: true } },
          event: { select: { name: true, slug: true, organization: { select: { name: true } } } },
        },
      }),
      this.prisma.order.count({ where, take: TOTAL_CAP + 1 }),
    ]);

    return keysetPage(
      rows.map((row) => ({
        id: row.id,
        code: row.code,
        status: row.status,
        kind: row.kind,
        buyerName: `${row.firstName} ${row.lastName}`.trim(),
        buyerEmail: row.email,
        total: moneyIn(toCurrencyCode(row.currency))(row.totalMinor),
        platformFee: moneyIn(toCurrencyCode(row.currency))(row.platformFeeMinor),
        itemCount: row.items.reduce((sum, { quantity }) => sum + quantity, 0),
        organizationId: row.organizationId,
        organizationName: row.event.organization.name,
        eventId: row.eventId,
        eventName: row.event.name,
        eventSlug: row.event.slug,
        paidAt: row.paidAt.toISOString(),
        payment: paymentSummaryOf(row),
      })),
      rows,
      counted,
      query,
      NEWEST_FIRST,
    );
  }

  /** What an action's log entry calls its target, and whether it's there. */
  async labelOfUser(id: string) {
    return this.prisma.user.findUnique({ where: { id }, select: { name: true, email: true } });
  }
}
