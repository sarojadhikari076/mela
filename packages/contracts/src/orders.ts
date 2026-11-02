import { z } from 'zod';

import { moneySchema } from './catalog.js';
import { answeredQuestionSchema } from './checkout.js';
import { pageQuerySchema, pageSchema, searchTextSchema, sortQuery } from './pagination.js';

/** Orders hold names and emails, and the door only needs to find a ticket (doc 03). */
export const ORDER_READER_ROLES = ['owner', 'admin', 'event_manager', 'finance'] as const;

/** Health-related answers. Finance can read an order, and has no need of these (doc 09). */
export const SENSITIVE_ANSWER_ROLES = ['owner', 'admin', 'event_manager'] as const;

export const ORDER_STATUSES = ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED', 'CANCELLED'] as const;
export const ORDER_SORTS = ['paidAt', 'total', 'code', 'buyer'] as const;
export const AUDIENCE_SORTS = ['lastOrderAt', 'spent', 'orders', 'name'] as const;
/** How far back a sales chart can look. Left out, it covers everything. */
export const SALES_RANGES = [7, 30, 90] as const;

export const orderSummarySchema = z.object({
  id: z.uuid(),
  code: z.string(),
  status: z.enum(ORDER_STATUSES),
  buyerName: z.string(),
  email: z.string(),
  itemCount: z.number().int(),
  total: moneySchema,
  paidAt: z.iso.datetime(),
  eventId: z.uuid(),
  eventName: z.string(),
});

export const orderListSchema = pageSchema(orderSummarySchema);

export const listOrdersQuerySchema = pageQuerySchema.extend({
  /** Matches a code, a name or an email. */
  q: searchTextSchema,
  status: z.enum(ORDER_STATUSES).optional(),
  ...sortQuery(ORDER_SORTS, 'paidAt', 'desc'),
});

/** The same list across a whole organisation, which can narrow to one event. */
export const listOrganizationOrdersQuerySchema = listOrdersQuerySchema.extend({
  eventId: z.uuid().optional(),
});

export const orderDetailSchema = orderSummarySchema.extend({
  /** The event's, so times read as they did on the day. */
  timezone: z.string(),
  /** Before any discount. */
  subtotal: moneySchema,
  discount: moneySchema,
  promoCode: z.string().nullable(),
  bookingFee: moneySchema,
  platformFee: moneySchema,
  vat: moneySchema,
  /** What reaches the organiser's Stripe balance, before Stripe's own processing fee. */
  organiserReceives: moneySchema,
  feeMode: z.string(),
  phone: z.string(),
  /** Each line of the buyer's address, leaving out empty ones. Orders before phone and address have none. */
  address: z.array(z.string()),
  isEmailed: z.boolean(),
  /** Null for a free order, which never reached Stripe. */
  paymentIntentId: z.string().nullable(),
  items: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      choices: z.array(z.string()),
      answers: z.array(answeredQuestionSchema),
      quantity: z.number().int(),
      unitPrice: moneySchema,
    }),
  ),
  /** Whole-order questions. Health-related answers aren't here, on any line. */
  answers: z.array(answeredQuestionSchema),
  /** Never includes the signed credential, which would let a viewer use the ticket. */
  tickets: z.array(
    z.object({ id: z.uuid(), name: z.string(), manualCode: z.string(), status: z.string() }),
  ),
});

/** A download is the whole filtered set, so it takes the list's filters and no paging. */
export const exportOrdersQuerySchema = z.object({
  q: searchTextSchema,
  status: z.enum(ORDER_STATUSES).optional(),
  eventId: z.uuid().optional(),
});

export const listAttendeesQuerySchema = pageQuerySchema.extend({
  /** Matches a name, an email, an order code or a door code. */
  q: searchTextSchema,
});

/** One person's way in. Until attendee details arrive, each ticket carries the buyer's name. */
export const attendeeSchema = z.object({
  id: z.uuid(),
  ticketName: z.string(),
  manualCode: z.string(),
  status: z.string(),
  buyerName: z.string(),
  email: z.string(),
  orderId: z.uuid(),
  orderCode: z.string(),
});

export const attendeeListSchema = pageSchema(attendeeSchema);

export const sensitiveAnswersSchema = z.object({
  items: z.array(answeredQuestionSchema.extend({ orderItemId: z.uuid().nullable() })),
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

/** Amounts and counts for one calendar day, in the event's timezone. Quiet days are zero. */
export const salesPointSchema = z.object({
  date: z.iso.date(),
  orders: z.number().int(),
  items: z.number().int(),
  gross: moneySchema,
  organiserReceives: moneySchema,
});

const salesTotalsSchema = z.object({
  orders: z.number().int(),
  items: z.number().int(),
  gross: moneySchema,
});

export const salesTrendSchema = z.object({
  points: z.array(salesPointSchema),
  totals: salesTotalsSchema,
  /** The same number of days before these. Null when no range was asked for. */
  previous: salesTotalsSchema.nullable(),
});

export const salesTrendQuerySchema = z.object({
  days: z.coerce
    .number()
    .int()
    .refine((days) => (SALES_RANGES as readonly number[]).includes(days), 'Choose a listed range')
    .optional(),
});

/** How many days of `dailySold` a ticket's drawer charts. */
export const TICKET_SALES_DAYS = 30;

export const ticketSalesSchema = z.object({
  ticketTypeId: z.uuid(),
  /** Orders holding at least one of this ticket. */
  orderCount: z.number().int(),
  sold: z.number().int(),
  revenue: moneySchema,
  lastSoldAt: z.iso.datetime().nullable(),
  /** Oldest first, ending today in the event's timezone. */
  dailySold: z.array(z.number().int()),
  recentOrders: z.array(
    z.object({
      id: z.uuid(),
      code: z.string(),
      buyerName: z.string(),
      quantity: z.number().int(),
      status: z.enum(ORDER_STATUSES),
      paidAt: z.iso.datetime(),
    }),
  ),
});

export const eventSalesSchema = z.object({
  eventId: z.uuid(),
  orders: z.number().int(),
  items: z.number().int(),
  gross: moneySchema,
  organiserReceives: moneySchema,
});

export const eventSalesListSchema = z.object({ items: z.array(eventSalesSchema) });

export const audienceMemberSchema = z.object({
  email: z.string(),
  name: z.string(),
  orders: z.number().int(),
  items: z.number().int(),
  spent: moneySchema,
  lastOrderAt: z.iso.datetime(),
});

export const audienceListSchema = pageSchema(audienceMemberSchema);

export const listAudienceQuerySchema = pageQuerySchema.extend({
  q: searchTextSchema,
  ...sortQuery(AUDIENCE_SORTS, 'lastOrderAt', 'desc'),
});

export type OrderSummary = z.infer<typeof orderSummarySchema>;
export type OrderList = z.infer<typeof orderListSchema>;
export type OrderDetail = z.infer<typeof orderDetailSchema>;
export type ExportOrdersQuery = z.infer<typeof exportOrdersQuerySchema>;
export type ListAttendeesQuery = z.infer<typeof listAttendeesQuerySchema>;
export type Attendee = z.infer<typeof attendeeSchema>;
export type AttendeeList = z.infer<typeof attendeeListSchema>;
export type SensitiveAnswers = z.infer<typeof sensitiveAnswersSchema>;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
export type ListOrganizationOrdersQuery = z.infer<typeof listOrganizationOrdersQuerySchema>;
export type SalesTrend = z.infer<typeof salesTrendSchema>;
export type SalesPoint = z.infer<typeof salesPointSchema>;
export type SalesTrendQuery = z.infer<typeof salesTrendQuerySchema>;
export type TicketSales = z.infer<typeof ticketSalesSchema>;
export type EventSales = z.infer<typeof eventSalesSchema>;
export type EventSalesList = z.infer<typeof eventSalesListSchema>;
export type AudienceMember = z.infer<typeof audienceMemberSchema>;
export type AudienceList = z.infer<typeof audienceListSchema>;
export type ListAudienceQuery = z.infer<typeof listAudienceQuerySchema>;
export type SalesSummary = z.infer<typeof salesSummarySchema>;
