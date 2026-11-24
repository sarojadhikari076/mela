import type { LookupContact, OrderEventType, OrderStatus } from '@mela/contracts';
import { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import type { Page } from '#core/queue/batches.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { buyerOrdersWhere } from './buyer-orders.js';

const BUYER_ORDERS_LIMIT = 100;
const WITH_ITEMS = { items: { orderBy: { id: 'asc' } } } as const;

export type OrderRecord = Prisma.OrderGetPayload<{ include: typeof WITH_ITEMS }>;

type NewAnswer = { question: string; answer: string; isSensitive: boolean };

export type NewOrder = Prisma.OrderUncheckedCreateInput & {
  /** Each takes the order's id, organisation and event as it is written. */
  items: (Omit<Prisma.OrderItemCreateManyInput, 'orderId' | 'organizationId' | 'eventId'> & {
    answers: NewAnswer[];
  })[];
  /** Whole-order questions. */
  answers: NewAnswer[];
};

/** What a settled refund writes back onto the order it came from. */
type SettledRefund = {
  refundedMinor: number;
  status: OrderStatus;
  platformFeeRefundedMinor?: number;
};

type VersionedOrderArgs = { id: string; organizationId: string; version: number };

type TimelineClient = Pick<Prisma.TransactionClient, 'orderEvent'>;
export type TimelineEntry = {
  order: { id: string; organizationId: string };
  type: OrderEventType;
  data?: Record<string, string>;
  /** Whoever is acting now, unless someone outside the team is. */
  actorName?: string;
};

/** The line a new order's timeline opens with, which the order's id completes. */
export type OrderOpening = Omit<TimelineEntry, 'order'>;

/**
 * Data access. Every write takes its caller's transaction, because an order's rows, its timeline
 * entry and the event it queues have to be saved or lost together. `OrderTimeline` owns the
 * transactions for the three "this email went" writes.
 */
@Injectable()
export class OrdersRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantPrisma: TenantPrismaService,
    private readonly audit: AuditLog,
    private readonly clock: Clock,
  ) {}

  /** Takes the caller's transaction, so the timeline can't disagree with the change. */
  async recordEvent(
    client: TimelineClient,
    { order, type, data = {}, actorName = this.audit.actorName }: TimelineEntry,
  ): Promise<void> {
    await client.orderEvent.create({
      data: {
        organizationId: order.organizationId,
        orderId: order.id,
        type,
        data,
        actorName,
        occurredAt: this.clock.now(),
      },
    });
  }

  /**
   * Inside a purchase's transaction, so sold capacity and its order can't disagree. The caller
   * writes the timeline entry and the `order.paid` event, because only it knows whether this is
   * a purchase or a guest the team added.
   */
  async create(
    transaction: Prisma.TransactionClient,
    { items, answers, ...order }: NewOrder,
  ): Promise<string> {
    const { id, organizationId, eventId } = await transaction.order.create({ data: order });
    const rows: Prisma.OrderAnswerCreateManyInput[] = answers.map((answer) => ({
      ...answer,
      organizationId,
      eventId,
      orderId: id,
    }));

    // One at a time, because each answer needs the id of the item it belongs to.
    for (const { answers: itemAnswers, ...item } of items) {
      const { id: orderItemId } = await transaction.orderItem.create({
        data: { ...item, orderId: id, organizationId, eventId },
      });

      rows.push(
        ...itemAnswers.map((answer) => ({
          ...answer,
          organizationId,
          eventId,
          orderId: id,
          orderItemId,
        })),
      );
    }

    await transaction.orderAnswer.createMany({ data: rows });

    return id;
  }

  findByCheckout(checkoutId: string): Promise<{ id: string; code: string } | null> {
    return this.prisma.order.findUnique({
      where: { checkoutId },
      select: { id: true, code: true },
    });
  }

  find(id: string) {
    return this.prisma.order.findUnique({ where: { id }, include: WITH_ITEMS });
  }

  /**
   * What a paid order meant for its event's sales (decision 1016): its items with the pools they
   * drew on, the event it's for by name, and whether it was the event's first sale, the earliest
   * paid order that wasn't a guest's. Read by the worker, which has no member to scope it.
   */
  async saleOf(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      select: {
        id: true,
        kind: true,
        organizationId: true,
        eventId: true,
        event: { select: { name: true } },
        items: { select: { ticketTypeId: true, nameSnapshot: true, poolIds: true } },
      },
    });

    if (!order || order.kind === 'GUEST') {
      return null;
    }

    const first = await this.prisma.order.findFirst({
      where: { eventId: order.eventId, kind: { not: 'GUEST' } },
      orderBy: [{ paidAt: 'asc' }, { id: 'asc' }],
      select: { id: true },
    });

    return { ...order, isFirstSale: first?.id === order.id };
  }

  /**
   * The same row, but only if the member asking may see it. `find` is unscoped for the buyer paths,
   * which carry a signed token rather than a session, and comparing `organizationId` after it
   * checks the organisation but not the event an event manager is scoped to (doc 03). The tenant
   * client adds both, so this answers nothing for an event they do not work.
   */
  findForOrganizer(id: string) {
    return this.tenantPrisma.client.order.findFirst({ where: { id }, include: WITH_ITEMS });
  }

  /** The buyer's way in, so with what their page shows beside the tickets: its invoice (468). */
  findByCode(code: string) {
    return this.prisma.order.findUnique({
      where: { code },
      include: {
        ...WITH_ITEMS,
        invoice: { select: { kind: true, fiscalYear: true, number: true, issuedAt: true } },
      },
    });
  }

  /** For a buyer who has proved their contact, so it crosses organisations as they do. */
  async hasBuyer(contact: LookupContact): Promise<boolean> {
    const found = await this.prisma.order.findFirst({
      where: buyerOrdersWhere(contact),
      select: { id: true },
    });

    return found !== null;
  }

  listForBuyer(contact: LookupContact) {
    return this.prisma.order.findMany({
      where: buyerOrdersWhere(contact),
      include: {
        event: {
          select: {
            name: true,
            timezone: true,
            venueName: true,
            city: true,
            occurrences: { select: { startsAt: true }, orderBy: { startsAt: 'asc' }, take: 1 },
          },
        },
      },
      orderBy: { paidAt: 'desc' },
      take: BUYER_ORDERS_LIMIT,
    });
  }

  /** From the worker, which runs for every tenant. Doc 09 keeps these until the event is over. */
  async deleteSensitiveAnswers(endedBefore: Date): Promise<number> {
    return this.prisma.$executeRaw`
      DELETE FROM order_answer answer
      WHERE answer.is_sensitive
        AND NOT EXISTS (
          SELECT 1 FROM occurrence
          WHERE occurrence.event_id = answer.event_id
            AND occurrence.ends_at >= ${endedBefore}
        )
    `;
  }

  /** Locks the order, so refunds and cancelling happen one at a time. Null if it's another's. */
  async lock(transaction: Prisma.TransactionClient, organizationId: string, id: string) {
    await transaction.$queryRaw`
      SELECT 1 FROM "order"
      WHERE id = ${id}::uuid AND organization_id = ${organizationId}::uuid
      FOR UPDATE
    `;

    return transaction.order.findFirst({
      where: { id, organizationId },
      include: {
        ...WITH_ITEMS,
        tickets: {
          orderBy: [{ orderItemId: 'asc' }, { position: 'asc' }],
          include: { scans: { where: { result: 'ADMITTED', voidedAt: null } } },
        },
        refunds: { where: { status: 'PENDING' } },
      },
    });
  }

  /**
   * Orders on one event still owed their reminder: ones with tickets that work, whose buyer
   * expects email, and that weren't bought so recently that the confirmation is still fresh.
   */
  listDueReminder(eventId: string, paidBefore: Date, { after, limit }: Page) {
    return this.prisma.order.findMany({
      where: {
        eventId,
        ...(after !== undefined && { id: { gt: after } }),
        status: { in: ['PAID', 'PARTIALLY_REFUNDED'] },
        reminderSentAt: null,
        sendEmail: true,
        email: { not: '' },
        paidAt: { lt: paidBefore },
      },
      orderBy: { id: 'asc' },
      take: limit,
      include: WITH_ITEMS,
    });
  }

  /**
   * `reminderSentAt` is in the same statement as the check, so a second worker gets false here
   * and can't add a second timeline entry.
   */
  async markReminded(
    transaction: Prisma.TransactionClient,
    id: string,
    now: Date,
  ): Promise<boolean> {
    const { count } = await transaction.order.updateMany({
      where: { id, reminderSentAt: null },
      data: { reminderSentAt: now },
    });

    return count > 0;
  }

  async markCancelEmailed(
    transaction: Prisma.TransactionClient,
    id: string,
    now: Date,
  ): Promise<void> {
    await transaction.order.updateMany({ where: { id }, data: { cancelEmailSentAt: now } });
  }

  async markEmailed(transaction: Prisma.TransactionClient, id: string, now: Date): Promise<void> {
    await transaction.order.updateMany({ where: { id }, data: { emailSentAt: now } });
  }

  /**
   * The order and its items as they stand inside a settling refund's transaction, which is the
   * only place the refunded quantities just written can be read back.
   */
  readSettled(transaction: Prisma.TransactionClient, id: string) {
    return transaction.order.findUniqueOrThrow({
      where: { id },
      include: { items: true, tickets: true },
    });
  }

  /**
   * How much of one item has gone back. Called inside the refund's transaction, once per item, so
   * the quantities and the voided tickets are saved or lost together.
   */
  async refundItems(
    transaction: Prisma.TransactionClient,
    counts: Iterable<readonly [string, number]>,
  ): Promise<void> {
    for (const [id, quantity] of counts) {
      await transaction.orderItem.update({
        where: { id },
        data: { refundedQuantity: { increment: quantity } },
      });
    }
  }

  /** What a settled refund leaves on the order. `refundedStatus` decides the status. */
  async applyRefund(
    transaction: Prisma.TransactionClient,
    id: string,
    refunded: SettledRefund,
  ): Promise<void> {
    await transaction.order.update({ where: { id }, data: refunded });
  }

  async markCancelled(
    transaction: Prisma.TransactionClient,
    id: string,
    cancelledAt: Date,
  ): Promise<void> {
    await transaction.order.update({ where: { id }, data: { status: 'CANCELLED', cancelledAt } });
  }

  /**
   * Takes the caller's `If-Match` version in the same statement as the increment, so two editors
   * cannot both win. False means somebody else saved first.
   */
  async bumpVersion(
    transaction: Prisma.TransactionClient,
    { id, organizationId, version }: VersionedOrderArgs,
  ): Promise<boolean> {
    const { count } = await transaction.order.updateMany({
      where: { id, organizationId, version },
      data: { version: { increment: 1 } },
    });

    return count > 0;
  }
}
