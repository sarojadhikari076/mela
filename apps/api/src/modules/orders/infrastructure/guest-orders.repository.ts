import { Injectable } from '@nestjs/common';
import type { GuestUpdate, ListGuestsQuery } from '@ticketpulse/contracts';
import type { Prisma } from '@ticketpulse/db';

import { everyWord, pageWindow } from '../../../core/http/pagination.js';
import { TenantPrismaService } from '../../../core/tenancy/tenant-prisma.service.js';
import { Clock } from '../../../core/time/clock.js';

const SEARCHED_FIELDS = ['code', 'email', 'firstName', 'lastName', 'guestNote'] as const;
const EXPORT_LIMIT = 50_000;

const WITH_GUEST = {
  items: { orderBy: { id: 'asc' } },
  guestImport: { select: { fileName: true } },
  tickets: {
    select: {
      id: true,
      scans: { where: { result: 'ADMITTED', voidedAt: null }, select: { id: true }, take: 1 },
    },
  },
} satisfies Prisma.OrderInclude;

export type GuestOrderRecord = Prisma.OrderGetPayload<{ include: typeof WITH_GUEST }>;

/** A revoked guest is a cancelled order, kept so the door's history and the audit log stay true. */
const statusWhere = (status: ListGuestsQuery['status']): Prisma.OrderWhereInput =>
  status === undefined
    ? {}
    : status === 'ACTIVE'
      ? { status: { not: 'CANCELLED' } }
      : { status: 'CANCELLED' };

type UpdateArgs = { organizationId: string; eventId: string; id: string; version: number };

/** The orders behind a guest list. They're orders, so this module owns the table they live in. */
@Injectable()
export class GuestOrdersRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly clock: Clock,
  ) {}

  async page(eventId: string, query: ListGuestsQuery) {
    const where: Prisma.OrderWhereInput = {
      eventId,
      kind: 'GUEST',
      ...statusWhere(query.status),
      AND: everyWord(query.q, SEARCHED_FIELDS),
    };
    const [rows, total, active] = await Promise.all([
      this.prisma.client.order.findMany({
        where,
        include: WITH_GUEST,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        ...pageWindow(query),
      }),
      this.prisma.client.order.count({ where }),
      this.prisma.client.issuedTicket.count({
        where: { eventId, status: 'VALID', order: { kind: 'GUEST' } },
      }),
    ]);

    return { rows, total, active };
  }

  find(eventId: string, id: string) {
    return this.prisma.client.order.findFirst({
      where: { id, eventId, kind: 'GUEST' },
      include: WITH_GUEST,
    });
  }

  listForExport(eventId: string) {
    return this.prisma.client.order.findMany({
      where: { eventId, kind: 'GUEST' },
      include: WITH_GUEST,
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
      take: EXPORT_LIMIT,
    });
  }

  /** Everyone still on the list, to spot the same person added twice. */
  listed(eventId: string) {
    return this.prisma.client.order.findMany({
      where: { eventId, kind: 'GUEST', status: { not: 'CANCELLED' } },
      select: { firstName: true, lastName: true, email: true },
    });
  }

  /**
   * False when someone else saved first, or the guest was revoked. The tickets are touched too,
   * because a scanner's manifest only fetches tickets changed since it last looked, and the name
   * it shows is the guest's.
   */
  async update(
    transaction: Prisma.TransactionClient,
    where: UpdateArgs,
    { firstName, lastName, email, note }: GuestUpdate,
  ): Promise<boolean> {
    const { count } = await transaction.order.updateMany({
      where: { ...where, kind: 'GUEST', status: { not: 'CANCELLED' } },
      data: { firstName, lastName, email, guestNote: note, version: { increment: 1 } },
    });

    if (count > 0) {
      await transaction.issuedTicket.updateMany({
        where: { orderId: where.id },
        data: { updatedAt: this.clock.now() },
      });
    }

    return count > 0;
  }

  /** Inside the caller's transaction, after its tickets are void and its places back. */
  async revoke(transaction: Prisma.TransactionClient, id: string): Promise<void> {
    await transaction.order.update({
      where: { id },
      data: { status: 'CANCELLED', cancelledAt: this.clock.now(), version: { increment: 1 } },
    });
  }
}
