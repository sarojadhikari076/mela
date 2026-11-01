import { Injectable } from '@nestjs/common';
import { SUPPORTED_CURRENCIES } from '@ticketpulse/contracts';
import type {
  ListOrdersQuery,
  OrderDetail,
  OrderList,
  OrderSummary,
  SalesSummary,
} from '@ticketpulse/contracts';
import { z } from 'zod';

import { EventsService } from '../../events/index.js';
import { OrderNotFoundError } from '../domain/order-errors.js';
import { OrdersReaderRepository } from '../infrastructure/orders-reader.repository.js';

type SummaryRow = {
  id: string;
  code: string;
  status: OrderSummary['status'];
  firstName: string;
  lastName: string;
  email: string;
  totalMinor: number;
  currency: string;
  paidAt: Date;
  items: { quantity: number }[];
};

const CURRENCY = SUPPORTED_CURRENCIES[0];
const currencySchema = z.enum(SUPPORTED_CURRENCIES);

function toSummary(row: SummaryRow): OrderSummary {
  const { id, code, status, firstName, lastName, email, totalMinor, paidAt, items } = row;

  return {
    id,
    code,
    status,
    buyerName: `${firstName} ${lastName}`,
    email,
    itemCount: items.reduce((total, { quantity }) => total + quantity, 0),
    total: { amountMinor: totalMinor, currency: currencySchema.parse(row.currency) },
    paidAt: paidAt.toISOString(),
  };
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly orders: OrdersReaderRepository,
    private readonly events: EventsService,
  ) {}

  async list(eventId: string, query: ListOrdersQuery): Promise<OrderList> {
    await this.events.find(eventId);

    const rows = await this.orders.list(eventId, query);
    const page = rows.slice(0, query.limit);

    return {
      items: page.map(toSummary),
      nextCursor: rows.length > query.limit ? (page.at(-1)?.id ?? null) : null,
    };
  }

  async find(eventId: string, id: string): Promise<OrderDetail> {
    await this.events.find(eventId);

    const order = z.uuid().safeParse(id).success ? await this.orders.find(eventId, id) : null;

    if (!order) {
      throw new OrderNotFoundError();
    }

    const currency = currencySchema.parse(order.currency);
    const money = (amountMinor: number) => ({ amountMinor, currency });

    return {
      ...toSummary(order),
      subtotal: money(order.subtotalMinor - order.discountMinor),
      bookingFee: money(order.buyerFeeMinor),
      platformFee: money(order.platformFeeMinor),
      vat: money(order.vatMinor),
      organiserReceives: money(order.totalMinor - order.platformFeeMinor),
      feeMode: order.feeMode,
      isEmailed: order.emailSentAt !== null,
      paymentIntentId: order.paymentIntentId,
      items: order.items.map(({ id: itemId, nameSnapshot, choiceNames, quantity, ...item }) => ({
        id: itemId,
        name: nameSnapshot,
        choices: choiceNames,
        quantity,
        unitPrice: money(item.unitPriceMinor),
      })),
      tickets: order.tickets.map(({ id: ticketId, name, manualCode, status }) => ({
        id: ticketId,
        name,
        manualCode,
        status,
      })),
    };
  }

  async eventSales(eventId: string): Promise<SalesSummary> {
    await this.events.find(eventId);

    return this.sales(eventId);
  }

  /** Doc 04: only totals that are true, so this reads orders and never stock. */
  async sales(eventId: string | null): Promise<SalesSummary> {
    const { totals, items } = await this.orders.sales(eventId);
    const money = (amountMinor: number) => ({ amountMinor, currency: CURRENCY });
    const byTicket = new Map<string, SalesSummary['byTicket'][number]>();

    for (const { ticketTypeId, nameSnapshot, quantity, unitPriceMinor, discountMinor } of items) {
      const known = byTicket.get(ticketTypeId);
      const revenue = unitPriceMinor * quantity - discountMinor;

      byTicket.set(ticketTypeId, {
        ticketTypeId,
        name: nameSnapshot,
        sold: (known?.sold ?? 0) + quantity,
        revenue: money((known?.revenue.amountMinor ?? 0) + revenue),
      });
    }

    const gross = totals._sum.totalMinor ?? 0;

    return {
      orderCount: totals._count._all,
      itemCount: items.reduce((total, { quantity }) => total + quantity, 0),
      gross: money(gross),
      organiserReceives: money(gross - (totals._sum.platformFeeMinor ?? 0)),
      byTicket: [...byTicket.values()],
    };
  }
}
