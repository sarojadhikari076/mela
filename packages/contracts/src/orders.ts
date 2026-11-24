import { z } from 'zod';

import { currencyChoiceShape, currencyQuerySchema, moneySchema } from './catalog.js';
import {
  ADDRESS_LINE_MAX_LENGTH,
  answeredQuestionSchema,
  BUYER_NAME_MAX_LENGTH,
  POSTCODE_MAX_LENGTH,
  UK_POSTCODE_PATTERN,
} from './checkout.js';
import { COUNTRY_CODES } from './countries.js';
import { orderInvoiceSchema } from './invoices.js';
import { PHONE_CHANNELS } from './messaging.js';
import { orNull } from './nullable.js';
import { ORDER_STATUSES } from './order-status.js';
import { pageQuerySchema, pageSchema, searchTextSchema, sortQuery } from './pagination.js';
import { paymentSummarySchema } from './payments.js';
import { phoneSchema } from './phone.js';
import { optionalEmailInput, singleLine } from './text.js';

/**
 * A guest is an order nobody paid for, so it never counts as a sale (doc 14). A box office order
 * was paid at the door, in cash, to the organiser's QR or on their card terminal (decision 456).
 */
export const ORDER_KINDS = ['SALE', 'GUEST', 'BOX_OFFICE'] as const;

export type OrderKind = (typeof ORDER_KINDS)[number];

/** The kinds that are sales, which an organiser's orders, takings and reports count. */
export const SOLD_ORDER_KINDS = ['SALE', 'BOX_OFFICE'] as const satisfies readonly OrderKind[];

/** How a box office sale was paid. None of it passes through Mela. */
export const DOOR_PAYMENTS = ['CASH', 'QR', 'CARD'] as const;

export type DoorPayment = (typeof DOOR_PAYMENTS)[number];
export const ORDER_SORTS = ['paidAt', 'total', 'code', 'buyer'] as const;
export const AUDIENCE_SORTS = ['lastOrderAt', 'spent', 'orders', 'name'] as const;
/** How far back a sales chart can look. Left out, it covers everything. */
export const SALES_RANGES = [7, 30, 90] as const;

export const orderSummarySchema = z.object({
  id: z.uuid(),
  code: z.string(),
  status: z.enum(ORDER_STATUSES),
  buyerName: z.string(),
  /** Empty for a buyer who chose SMS instead (decision 448), when `phone` is how to reach them. */
  email: z.string(),
  phone: z.string(),
  itemCount: z.number().int(),
  total: moneySchema,
  paidAt: z.iso.datetime(),
  eventId: z.uuid(),
  eventName: z.string(),
  /** How a box office sale was paid, or null for any other order. */
  doorPayment: orNull(z.enum(DOOR_PAYMENTS)),
});

/**
 * How many orders each state holds under the list's search, event and days, but not its status,
 * so every tab says what it holds whichever is open. Exact, unlike a capped `total`: one grouped
 * read counts them all, and Prisma cannot stop a grouped count at a cap.
 */
export const orderCountsSchema = z.object({
  ALL: z.int(),
  PAID: z.int(),
  PARTIALLY_REFUNDED: z.int(),
  REFUNDED: z.int(),
  CANCELLED: z.int(),
}) satisfies z.ZodType<Record<OrderStatus | 'ALL', number>>;

export const orderListSchema = pageSchema(orderSummarySchema).extend({
  counts: orderCountsSchema,
});

/**
 * A calendar day, as `YYYY-MM-DD`, in the timezone the list is read in -- the event's own on an
 * event's orders, and the UK's across an organisation, which is the timezone those rows are
 * already shown in. A day, not an instant, because an organiser reconciling a weekend thinks in
 * days and because an instant would make the same link mean different orders to two people.
 */
export const daySchema = z.iso.date().optional();

export const listOrdersQuerySchema = pageQuerySchema.extend({
  /** Matches a code, a name or an email. */
  q: searchTextSchema,
  status: z.enum(ORDER_STATUSES).optional(),
  /** Paid on or after this day. */
  from: daySchema,
  /** Paid on or before this day, the whole of it included. */
  to: daySchema,
  ...sortQuery(ORDER_SORTS, 'paidAt', 'desc'),
});

/** The same list across a whole organisation, which can narrow to one event. */
export const listOrganizationOrdersQuerySchema = listOrdersQuerySchema.extend({
  eventId: z.uuid().optional(),
});

export const REFUND_STATUSES = ['PENDING', 'SUCCEEDED', 'FAILED'] as const;
export const REFUND_KINDS = ['FULL', 'ITEMS', 'AMOUNT'] as const;
/** The first three are what Stripe understands. See `STRIPE_REFUND_REASONS`. */
export const REFUND_REASONS = [
  'REQUESTED_BY_CUSTOMER',
  'DUPLICATE',
  'FRAUDULENT',
  'EVENT_CHANGED',
  'EVENT_CANCELLED',
  'OTHER',
] as const;

export const refundSchema = z.object({
  id: z.uuid(),
  status: z.enum(REFUND_STATUSES),
  kind: z.enum(REFUND_KINDS),
  reason: z.enum(REFUND_REASONS),
  amount: moneySchema,
  includeFees: z.boolean(),
  actorName: z.string(),
  /** Stripe's words or ours, to show the organiser. */
  failureReason: orNull(z.string()),
  /** Sent by Mela's staff from the wallet's portal, within seven days (decision 465). */
  byHand: z.boolean(),
  createdAt: z.iso.datetime(),
});

/** Chosen twice is counted twice, and what is counted here is money. See `refund-quote.ts`. */
const isDistinct = (values: string[]) => new Set(values).size === values.length;

const AMOUNT_NEEDED = 'Enter an amount to refund';
const NAMES_NOTHING = 'Choose at least one ticket or add-on to refund';
const NOT_FOR_THIS_KIND = 'Send only what this kind of refund uses';

const refundSelectionShape = z.strictObject({
  /** Everything left, chosen tickets and add-ons, or money only with the tickets left valid. */
  kind: z.enum(REFUND_KINDS),
  ticketIds: z
    .array(z.uuid())
    .max(200)
    .refine(isDistinct, 'Each ticket can only be chosen once')
    .default([]),
  /** Add-ons, which have no ticket to choose. */
  items: z
    .array(z.strictObject({ orderItemId: z.uuid(), quantity: z.number().int().min(1) }))
    .max(50)
    .refine(
      (items) => isDistinct(items.map(({ orderItemId }) => orderItemId)),
      'Each item can only be chosen once',
    )
    .default([]),
  includeFees: z.boolean().default(false),
  returnToSale: z.boolean().default(false),
  /** The only figure a browser sends, for `AMOUNT`. The server works out every other amount. */
  amountMinor: z.number().int().min(1).optional(),
});

type RefundSelectionFields = z.output<typeof refundSelectionShape>;

/**
 * What each `kind` may say (decision 552), so a request can't contradict itself: `FULL` is
 * everything left and names no tickets, add-ons or amount; `ITEMS` names at least one ticket or
 * add-on and no amount; `AMOUNT` is money only, with an amount and nothing else to choose.
 *
 * One object with these rules, not a union of three objects: nestjs-zod's DTO classes extend the
 * schema's type, which a union can't be, and the OpenAPI document stays one shape for the generated
 * client.
 */
function refundKindRules(selection: RefundSelectionFields, context: z.RefinementCtx) {
  const { kind, ticketIds, items, includeFees, returnToSale, amountMinor } = selection;
  const namesTickets = ticketIds.length + items.length > 0;

  if (kind === 'ITEMS') {
    if (!namesTickets) {
      context.addIssue({ code: 'custom', path: ['ticketIds'], message: NAMES_NOTHING });
    }

    if (amountMinor !== undefined) {
      context.addIssue({ code: 'custom', path: ['amountMinor'], message: NOT_FOR_THIS_KIND });
    }

    return;
  }

  if (kind === 'AMOUNT') {
    if (amountMinor === undefined) {
      context.addIssue({ code: 'custom', path: ['amountMinor'], message: AMOUNT_NEEDED });
    }

    if (namesTickets || includeFees || returnToSale) {
      context.addIssue({ code: 'custom', path: ['kind'], message: NOT_FOR_THIS_KIND });
    }

    return;
  }

  if (namesTickets || amountMinor !== undefined) {
    context.addIssue({ code: 'custom', path: ['kind'], message: NOT_FOR_THIS_KIND });
  }
}

export const refundSelectionSchema = refundSelectionShape.superRefine(refundKindRules);

export const createRefundSchema = refundSelectionShape
  .extend({
    /** Set by the browser, so a double click can't refund twice. */
    clientKey: z.uuid(),
    reason: z.enum(REFUND_REASONS),
    /** Doc 07: a ticket that's been used can only be refunded on purpose. */
    overrideScanned: z.boolean().default(false),
  })
  .superRefine(refundKindRules);

/** What a choice would give back, before anyone commits to it. */
export const refundQuoteSchema = z.object({ amount: moneySchema, maximum: moneySchema });

export const REFUND_RUN_STATUSES = ['NOT_STARTED', 'RUNNING', 'FINISHED'] as const;

/** Where refunding a whole cancelled event has got to. */
export const refundRunSchema = z.object({
  status: z.enum(REFUND_RUN_STATUSES),
  /** Orders still to refund or cancel, and what they're owed. */
  remainingOrders: z.number().int(),
  remaining: moneySchema,
  /** Refunds by this run that have finished. */
  refundedOrders: z.number().int(),
  refunded: moneySchema,
  inProgressOrders: z.number().int(),
  failures: z.array(
    z.object({
      orderId: z.uuid(),
      code: z.string(),
      buyerName: z.string(),
      amount: moneySchema,
      reason: z.string(),
    }),
  ),
  /** Paid some other way than Stripe, so they need sorting out by hand. */
  manualOrders: z.number().int(),
});

export const cancelOrderSchema = z.strictObject({
  returnToSale: z.boolean(),
  /** Doc 07: a ticket that's been used can only be taken back on purpose. */
  overrideScanned: z.boolean().default(false),
});

export const ORDER_EVENT_TYPES = [
  'ORDER_PLACED',
  /** Sold at the box office, by the seller named, paid as `data.payment` says (decision 456). */
  'SOLD_AT_BOX_OFFICE',
  'TICKETS_ISSUED',
  'TICKETS_EMAILED',
  /** Sent by SMS, or another paid channel, to the buyer's proved number (decision 448). */
  'TICKETS_TEXTED',
  /** The gateway refused the number, so nothing was charged. */
  'TICKETS_TEXT_FAILED',
  'TICKETS_RESEND_REQUESTED',
  'TICKETS_DOWNLOADED',
  'BUYER_CHANGED',
  'REFUND_REQUESTED',
  'REFUND_SUCCEEDED',
  'REFUND_FAILED',
  'REFUND_EMAILED',
  'ORDER_CANCELLED',
  'CANCELLATION_EMAILED',
  'ATTENDEE_CHANGED',
  'ATTENDEE_EMAIL_REQUESTED',
  'ATTENDEE_EMAILED',
  'REMINDER_EMAILED',
  'TICKET_ADMITTED',
  'TICKET_ADMISSION_UNDONE',
  'GUEST_ADDED',
  'GUEST_CHANGED',
  'GUEST_REVOKED',
  /** The buyer asked to be forgotten, so this order kept its money and lost its person. */
  'BUYER_DATA_ERASED',
] as const;

export const orderEventSchema = z.object({
  id: z.uuid(),
  type: z.enum(ORDER_EVENT_TYPES),
  /** The buyer, a member of the team, or Mela for what happened by itself. */
  actorName: z.string(),
  /** What the type needs to read as a sentence. Never an answer or a changed value. */
  data: z.record(z.string(), z.string()),
  occurredAt: z.iso.datetime(),
});

export const orderDetailSchema = orderSummarySchema.extend({
  /**
   * A guest is managed from the guest list, so it has no refund or cancel. A box office order is
   * cancelled, not refunded: its money was paid at the door and goes back by hand.
   */
  kind: z.enum(ORDER_KINDS),
  /** Who made a box office sale. Null for any other order. */
  soldByName: orNull(z.string()),
  /** Send this back in If-Match when editing the buyer. */
  version: z.number().int(),
  /** The event's, so times read as they did on the day. */
  timezone: z.string(),
  /** Before any discount. */
  subtotal: moneySchema,
  discount: moneySchema,
  promoCode: orNull(z.string()),
  bookingFee: moneySchema,
  /** SMS delivery, which the buyer chose and paid Mela for. Zero for most orders (decision 453). */
  messageFee: moneySchema,
  /** What Mela keeps, after any given back by a refund. The message fee is part of it. */
  platformFee: moneySchema,
  vat: moneySchema,
  /** What reaches the organiser's Stripe balance, before Stripe's own processing fee. */
  organiserReceives: moneySchema,
  /** Money that has really gone back to the buyer. */
  refunded: moneySchema,
  /** What can still be refunded, after anything in progress. */
  refundable: moneySchema,
  refunds: z.array(refundSchema),
  /** Its tax invoice, for a rupee order an organiser with a PAN sold (decision 468). */
  invoice: orderInvoiceSchema.nullable(),
  feeMode: z.string(),
  /** The two fields behind `buyerName`, so a name like "Mary Jane" + "Watson" isn't re-split. */
  nameFields: z.object({ firstName: z.string(), lastName: z.string() }),
  /** The fields behind `address`, so the buyer's details can be edited. */
  addressFields: z.object({
    addressLine1: z.string(),
    addressLine2: z.string(),
    city: z.string(),
    postcode: z.string(),
    country: z.string(),
  }),
  /** Each line of the buyer's address, leaving out empty ones. Orders before phone and address have none. */
  address: z.array(z.string()),
  isEmailed: z.boolean(),
  /** The paid channel the buyer picked for their tickets, or null for email alone (decision 447). */
  phoneChannel: z.enum(PHONE_CHANNELS).nullable(),
  /** Whether the buyer proved `phone` with a code at checkout. Only a proved number is texted. */
  isPhoneVerified: z.boolean(),
  /** Null for a free order, or a guest's, which no provider took. */
  payment: orNull(paymentSummarySchema),
  items: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      choices: z.array(z.string()),
      answers: z.array(answeredQuestionSchema),
      quantity: z.number().int(),
      unitPrice: moneySchema,
      itemType: z.string(),
      /** Already refunded, or on their way back. */
      refundedQuantity: z.number().int(),
    }),
  ),
  /** Whole-order questions. Health-related answers aren't here, on any line. */
  answers: z.array(answeredQuestionSchema),
  /** Never includes the signed credential, which would let a viewer use the ticket. */
  tickets: z.array(
    z.object({
      id: z.uuid(),
      orderItemId: z.uuid(),
      name: z.string(),
      manualCode: z.string(),
      status: z.string(),
      /** A refund for it is in progress, so it can't be chosen again. */
      isRefunding: z.boolean(),
      /** Who it's for, which is the buyer unless someone was named. */
      holderName: z.string(),
      /** Empty when nobody was named. */
      attendeeName: z.string(),
      attendeeEmail: z.string(),
      attendeeEmailedAt: z.iso.datetime().nullable(),
      /** When it was let in at the door. Null if it hasn't been. */
      admittedAt: z.iso.datetime().nullable(),
    }),
  ),
  /** Newest first. */
  timeline: z.array(orderEventSchema),
});

/**
 * As at checkout, but orders from before phone and address were asked for can leave them empty. The
 * email can be empty only on an order whose buyer proved their number instead (decision 448), which
 * the API checks, since only it knows.
 */
export const updateOrderBuyerSchema = z
  .strictObject({
    firstName: singleLine(BUYER_NAME_MAX_LENGTH).min(1, 'Enter a first name'),
    lastName: singleLine(BUYER_NAME_MAX_LENGTH).min(1, 'Enter a last name'),
    email: optionalEmailInput('Enter an email address like you@example.com'),
    phone: z.union([z.literal(''), phoneSchema]),
    addressLine1: singleLine(ADDRESS_LINE_MAX_LENGTH),
    addressLine2: singleLine(ADDRESS_LINE_MAX_LENGTH),
    city: singleLine(ADDRESS_LINE_MAX_LENGTH),
    postcode: singleLine(POSTCODE_MAX_LENGTH).toUpperCase(),
    country: z.union([z.literal(''), z.enum(COUNTRY_CODES)]),
  })
  .refine(
    ({ country, postcode }) =>
      postcode === '' || country !== 'GB' || UK_POSTCODE_PATTERN.test(postcode),
    { path: ['postcode'], message: 'Enter a postcode like BS1 5TR' },
  );

/** A download is the whole filtered set, so it takes the list's filters and no paging. */
export const exportOrdersQuerySchema = z.strictObject({
  q: searchTextSchema,
  status: z.enum(ORDER_STATUSES).optional(),
  eventId: z.uuid().optional(),
  from: daySchema,
  to: daySchema,
});

export const listAttendeesQuerySchema = pageQuerySchema.extend({
  /** Matches a name, an email, an order code or a door code. */
  q: searchTextSchema,
});

/** One person's way in: a ticket, and whoever it is for. */
export const attendeeSchema = z.object({
  id: z.uuid(),
  ticketName: z.string(),
  manualCode: z.string(),
  status: z.string(),
  /** Who it's for, which is the buyer unless someone was named. */
  holderName: z.string(),
  buyerName: z.string(),
  /** The named person's, or the buyer's. */
  email: z.string(),
  orderId: z.uuid(),
  orderCode: z.string(),
  /** From the guest list, not a sale. */
  isGuest: z.boolean(),
});

export const attendeeListSchema = pageSchema(attendeeSchema);

export const sensitiveAnswersSchema = z.object({
  items: z.array(answeredQuestionSchema.extend({ orderItemId: z.uuid().nullable() })),
});

export const salesSummarySchema = z.object({
  ...currencyChoiceShape,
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
  ...currencyChoiceShape,
  points: z.array(salesPointSchema),
  totals: salesTotalsSchema,
  /** The same number of days before these. Null when no range was asked for. */
  previous: salesTotalsSchema.nullable(),
});

/** An organisation's figures, in one currency at a time (decision 431). */
export const salesQuerySchema = currencyQuerySchema;

export const salesTrendQuerySchema = currencyQuerySchema.extend({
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
  /** Empty for a buyer who chose SMS and gave none (decision 448); `phone` is theirs then. */
  email: z.string(),
  phone: z.string(),
  name: z.string(),
  orders: z.number().int(),
  items: z.number().int(),
  /** One amount per currency they paid in, the organisation's main one first (decision 431). */
  spent: z.array(moneySchema),
  lastOrderAt: z.iso.datetime(),
});

export const audienceListSchema = pageSchema(audienceMemberSchema);

export const listAudienceQuerySchema = pageQuerySchema.extend({
  q: searchTextSchema,
  ...sortQuery(AUDIENCE_SORTS, 'lastOrderAt', 'desc'),
});

export type Refund = z.infer<typeof refundSchema>;
export type RefundReason = (typeof REFUND_REASONS)[number];
export type RefundSelection = z.infer<typeof refundSelectionSchema>;
export type CreateRefund = z.infer<typeof createRefundSchema>;
export type RefundRun = z.infer<typeof refundRunSchema>;
export type RefundQuote = z.infer<typeof refundQuoteSchema>;
export type CancelOrder = z.infer<typeof cancelOrderSchema>;
export type UpdateOrderBuyer = z.infer<typeof updateOrderBuyerSchema>;
export type OrderSummary = z.infer<typeof orderSummarySchema>;
export type OrderList = z.infer<typeof orderListSchema>;
export type OrderCounts = z.infer<typeof orderCountsSchema>;
export type OrderDetail = z.infer<typeof orderDetailSchema>;
export type OrderEvent = z.infer<typeof orderEventSchema>;
export type OrderEventType = (typeof ORDER_EVENT_TYPES)[number];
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
export type SalesQuery = z.infer<typeof salesQuerySchema>;
