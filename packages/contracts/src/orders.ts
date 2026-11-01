import { z } from 'zod';

import { moneySchema } from './catalog.js';

export const ORDER_PAGE_SIZE = 50;
const ORDER_SEARCH_MAX_LENGTH = 100;

/** Orders hold names and emails, and the door only needs to find a ticket (doc 03). */
export const ORDER_READER_ROLES = ['owner', 'admin', 'event_manager', 'finance'] as const;

export const ORDER_STATUSES = ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED', 'CANCELLED'] as const;

export const orderSummarySchema = z.object({
  id: z.uuid(),
  code: z.string(),
  status: z.enum(ORDER_STATUSES),
  buyerName: z.string(),
  email: z.string(),
  itemCount: z.number().int(),
  total: moneySchema,
  paidAt: z.iso.datetime(),
});

export const orderListSchema = z.object({
  items: z.array(orderSummarySchema),
  nextCursor: z.uuid().nullable(),
});

export const listOrdersQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(ORDER_PAGE_SIZE),
  cursor: z.uuid().optional(),
  /** Matches a code, a name or an email. Every word must match. */
  q: z.string().trim().max(ORDER_SEARCH_MAX_LENGTH).optional(),
});

export const orderDetailSchema = orderSummarySchema.extend({
  subtotal: moneySchema,
  bookingFee: moneySchema,
  platformFee: moneySchema,
  vat: moneySchema,
  /** What reaches the organiser's Stripe balance, before Stripe's own processing fee. */
  organiserReceives: moneySchema,
  feeMode: z.string(),
  isEmailed: z.boolean(),
  /** Null for a free order, which never reached Stripe. */
  paymentIntentId: z.string().nullable(),
  items: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      choices: z.array(z.string()),
      quantity: z.number().int(),
      unitPrice: moneySchema,
    }),
  ),
  /** Never includes the signed credential, which would let a viewer use the ticket. */
  tickets: z.array(
    z.object({ id: z.uuid(), name: z.string(), manualCode: z.string(), status: z.string() }),
  ),
});

export const salesSummarySchema = z.object({
  orderCount: z.number().int(),
  itemCount: z.number().int(),
  /** Everything buyers paid. */
  gross: moneySchema,
  organiserReceives: moneySchema,
  byTicket: z.array(
    z.object({
      ticketTypeId: z.uuid(),
      name: z.string(),
      sold: z.number().int(),
      revenue: moneySchema,
    }),
  ),
});

export type OrderSummary = z.infer<typeof orderSummarySchema>;
export type OrderList = z.infer<typeof orderListSchema>;
export type OrderDetail = z.infer<typeof orderDetailSchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
export type SalesSummary = z.infer<typeof salesSummarySchema>;
