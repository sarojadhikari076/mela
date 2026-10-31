import { z } from 'zod';

export const FEE_MODES = ['ABSORB', 'PASS_ON'] as const;
export const TICKET_KINDS = ['PAID', 'FREE', 'DONATION'] as const;
export const SUPPORTED_CURRENCIES = ['GBP'] as const;

/** What the item is. Only `ADMISSION` lets someone in, so only it issues a ticket with a QR code. */
export const TICKET_ITEM_TYPES = [
  'ADMISSION',
  'MERCHANDISE',
  'PARKING',
  'CAMPING',
  'FOOD_AND_DRINK',
  'UPGRADE',
  'OTHER',
] as const;
export const TICKET_SALE_MODES = ['STANDALONE', 'ADD_ON'] as const;
/** The organiser's intent. `TICKET_SALES_STATES` is what that means right now. */
export const TICKET_STATUSES = ['DRAFT', 'ACTIVE', 'PAUSED', 'ARCHIVED'] as const;
export const TICKET_VISIBILITIES = [
  'PUBLIC',
  'HIDDEN_WHEN_UNAVAILABLE',
  'UNLISTED',
  'STAFF_ONLY',
] as const;
/** Worked out by the API from the status, the dates, the stock and the event. Never stored. */
export const TICKET_SALES_STATES = [
  'DRAFT',
  'ARCHIVED',
  'PAUSED',
  'READY',
  'SCHEDULED',
  'WAITING_FOR_RELEASE',
  'ON_SALE',
  'SOLD_OUT',
  'ENDED',
] as const;

/** Stripe's minimum charge is lower, but a cheaper paid ticket would be mostly fees. */
export const MIN_PAID_PRICE_MINOR = 50;
export const MAX_PRICE_MINOR = 1_000_000;
export const MAX_POOL_CAPACITY = 1_000_000;
export const MAX_POOLS_PER_TICKET_TYPE = 10;
export const MAX_CATEGORIES_PER_EVENT = 30;
export const MAX_PER_ORDER = 100;
export const MAX_MINIMUM_AGE = 120;
export const DEFAULT_MAX_PER_ORDER = 10;
const NAME_MAX_LENGTH = 150;
const DESCRIPTION_MAX_LENGTH = 1_000;

const nameSchema = z
  .string()
  .trim()
  .min(1, 'Enter a name')
  .max(NAME_MAX_LENGTH, `Use ${String(NAME_MAX_LENGTH)} characters or fewer`);

const moneySchema = z.object({
  amountMinor: z.number().int(),
  currency: z.enum(SUPPORTED_CURRENCIES),
});

const instantSchema = z.iso.datetime({ offset: true });

/** Both ends can be left open. The first error's path is the field an organiser would change. */

function endsAfterStart(start: string | null, end: string | null): boolean {
  return !start || !end || Date.parse(end) > Date.parse(start);
}

export const poolInputSchema = z.strictObject({
  name: nameSchema,
  capacity: z.number().int().min(0).max(MAX_POOL_CAPACITY),
});

export const poolSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  capacity: z.number().int(),
  held: z.number().int(),
  sold: z.number().int(),
  available: z.number().int(),
  version: z.number().int(),
});

export const poolListSchema = z.object({ items: z.array(poolSchema) });

export const categoryInputSchema = z.strictObject({
  name: nameSchema,
  description: z.string().trim().max(DESCRIPTION_MAX_LENGTH),
});

export const categorySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string(),
  version: z.number().int(),
});

export const categoryListSchema = z.object({ items: z.array(categorySchema) });

export const categoryOrderSchema = z.strictObject({
  categoryIds: z
    .array(z.uuid())
    .min(1)
    .max(MAX_CATEGORIES_PER_EVENT)
    .refine((ids) => new Set(ids).size === ids.length, 'List each category once'),
});

/** A sensible set of columns to start from. Organisers can rename or remove any of them. */
export const CATEGORY_STARTERS = {
  FESTIVAL: ['General admission', 'VIP', 'Camping', 'Parking', 'Merchandise', 'Access'],
  GIG: ['Tickets', 'Merchandise', 'Access'],
  CONFERENCE: ['Passes', 'Workshops', 'Merchandise', 'Access'],
} as const;

export const categoryStarterSchema = z.strictObject({
  starter: z.enum(Object.keys(CATEGORY_STARTERS) as [keyof typeof CATEGORY_STARTERS]),
});

export const ticketMoveSchema = z.strictObject({
  categoryId: z.uuid(),
  /** The card this one lands in front of. Null puts it at the end of the category. */
  beforeTicketTypeId: z.uuid().nullable(),
});

/** Where everything sits after a move, so the board can settle on what the server decided. */
export const ticketBoardOrderSchema = z.object({
  categories: z.array(z.object({ id: z.uuid(), ticketTypeIds: z.array(z.uuid()) })),
});

export const ticketStatusInputSchema = z.strictObject({ status: z.enum(TICKET_STATUSES) });

export const ticketTypeInputSchema = z
  .strictObject({
    categoryId: z.uuid(),
    name: nameSchema,
    description: z.string().trim().max(DESCRIPTION_MAX_LENGTH),
    itemType: z.enum(TICKET_ITEM_TYPES),
    saleMode: z.enum(TICKET_SALE_MODES),
    visibility: z.enum(TICKET_VISIBILITIES),
    kind: z.enum(TICKET_KINDS),
    /** The price, or the smallest amount accepted for a donation ticket. */
    priceMinor: z.number().int().min(0).max(MAX_PRICE_MINOR),
    currency: z.enum(SUPPORTED_CURRENCIES),
    /** How many of this ticket can be sold, on top of any shared pools. */
    ownCapacity: z.number().int().min(0).max(MAX_POOL_CAPACITY).nullable(),
    poolIds: z
      .array(z.uuid())
      .max(MAX_POOLS_PER_TICKET_TYPE)
      .refine((ids) => new Set(ids).size === ids.length, 'Choose each pool once'),
    salesStartsAt: instantSchema.nullable(),
    salesEndsAt: instantSchema.nullable(),
    validFrom: instantSchema.nullable(),
    validUntil: instantSchema.nullable(),
    releaseAfterId: z.uuid().nullable(),
    minPerOrder: z.number().int().min(1).max(MAX_PER_ORDER),
    maxPerOrder: z.number().int().min(1).max(MAX_PER_ORDER),
    maxPerParent: z.number().int().min(1).max(MAX_PER_ORDER).nullable(),
    minimumAge: z.number().int().min(1).max(MAX_MINIMUM_AGE).nullable(),
    /** The tickets an add-on can be bought with. Empty means every admission ticket. */
    parentIds: z.array(z.uuid()).max(MAX_PER_ORDER),
  })
  .refine(({ kind, priceMinor }) => kind !== 'FREE' || priceMinor === 0, {
    path: ['priceMinor'],
    message: 'A free ticket has no price',
  })
  .refine(({ kind, priceMinor }) => kind !== 'PAID' || priceMinor >= MIN_PAID_PRICE_MINOR, {
    path: ['priceMinor'],
    message: 'Charge at least the minimum price',
  })
  .refine(({ ownCapacity, poolIds }) => ownCapacity !== null || poolIds.length > 0, {
    path: ['ownCapacity'],
    message: 'Set how many are available, or choose a capacity pool',
  })
  .refine(({ salesStartsAt, salesEndsAt }) => endsAfterStart(salesStartsAt, salesEndsAt), {
    path: ['salesEndsAt'],
    message: 'End sales after they start',
  })
  .refine(({ validFrom, validUntil }) => endsAfterStart(validFrom, validUntil), {
    path: ['validUntil'],
    message: 'End entry after it starts',
  })
  .refine(({ minPerOrder, maxPerOrder }) => maxPerOrder >= minPerOrder, {
    path: ['maxPerOrder'],
    message: 'Allow at least the minimum',
  })
  .refine(({ saleMode, maxPerParent }) => saleMode === 'ADD_ON' || maxPerParent === null, {
    path: ['maxPerParent'],
    message: 'Only add-ons have a limit per ticket',
  })
  .refine(({ saleMode, parentIds }) => saleMode === 'ADD_ON' || parentIds.length === 0, {
    path: ['parentIds'],
    message: 'Only add-ons are attached to other tickets',
  });

/** How much of a ticket is left. A ticket with several pools is limited by the tightest one. */
export const ticketStockSchema = z.object({
  capacity: z.number().int(),
  sold: z.number().int(),
  held: z.number().int(),
  available: z.number().int(),
});

export const ticketTypeSchema = z.object({
  id: z.uuid(),
  categoryId: z.uuid(),
  name: z.string(),
  description: z.string(),
  itemType: z.enum(TICKET_ITEM_TYPES),
  saleMode: z.enum(TICKET_SALE_MODES),
  status: z.enum(TICKET_STATUSES),
  visibility: z.enum(TICKET_VISIBILITIES),
  salesState: z.enum(TICKET_SALES_STATES),
  kind: z.enum(TICKET_KINDS),
  price: moneySchema,
  /** The ticket's own limit, or null when it only draws on shared pools. */
  ownCapacity: z.number().int().nullable(),
  /** Shared pools only. The ticket's own limit is `ownCapacity`. */
  poolIds: z.array(z.uuid()),
  stock: ticketStockSchema,
  salesStartsAt: z.iso.datetime().nullable(),
  salesEndsAt: z.iso.datetime().nullable(),
  validFrom: z.iso.datetime().nullable(),
  validUntil: z.iso.datetime().nullable(),
  releaseAfterId: z.uuid().nullable(),
  minPerOrder: z.number().int(),
  maxPerOrder: z.number().int(),
  maxPerParent: z.number().int().nullable(),
  minimumAge: z.number().int().nullable(),
  parentIds: z.array(z.uuid()),
  /** Calculated by the API. The all-in price is what a buyer sees first. */
  buyerPays: moneySchema,
  organiserReceives: moneySchema,
  version: z.number().int(),
});

/** In board order: by category, then by position within it. */
export const ticketTypeListSchema = z.object({ items: z.array(ticketTypeSchema) });

/** Live conditions an organiser may want to act on, so they clear themselves when resolved. */
export const ATTENTION_KINDS = ['SOLD_OUT', 'LOW_STOCK', 'SALES_ENDING', 'PAUSED'] as const;

export const attentionItemSchema = z.object({
  kind: z.enum(ATTENTION_KINDS),
  eventId: z.uuid(),
  eventName: z.string(),
  ticketTypeId: z.uuid(),
  ticketName: z.string(),
  available: z.number().int(),
  salesEndsAt: z.iso.datetime().nullable(),
});

export const attentionListSchema = z.object({ items: z.array(attentionItemSchema) });

export type PoolInput = z.infer<typeof poolInputSchema>;
export type PoolView = z.infer<typeof poolSchema>;
export type PoolList = z.infer<typeof poolListSchema>;
export type TicketTypeInput = z.infer<typeof ticketTypeInputSchema>;
export type TicketTypeView = z.infer<typeof ticketTypeSchema>;
export type TicketTypeList = z.infer<typeof ticketTypeListSchema>;
export type AttentionItem = z.infer<typeof attentionItemSchema>;
export type AttentionKind = (typeof ATTENTION_KINDS)[number];
export type AttentionList = z.infer<typeof attentionListSchema>;
export type TicketKind = (typeof TICKET_KINDS)[number];
export type TicketItemType = (typeof TICKET_ITEM_TYPES)[number];
export type TicketSaleMode = (typeof TICKET_SALE_MODES)[number];
export type TicketStatus = (typeof TICKET_STATUSES)[number];
export type TicketVisibility = (typeof TICKET_VISIBILITIES)[number];
export type TicketSalesState = (typeof TICKET_SALES_STATES)[number];
export type TicketStock = z.infer<typeof ticketStockSchema>;
export type TicketMove = z.infer<typeof ticketMoveSchema>;
export type TicketBoardOrder = z.infer<typeof ticketBoardOrderSchema>;
export type CategoryInput = z.infer<typeof categoryInputSchema>;
export type CategoryView = z.infer<typeof categorySchema>;
export type CategoryList = z.infer<typeof categoryListSchema>;
export type CategoryOrder = z.infer<typeof categoryOrderSchema>;
export type CategoryStarter = keyof typeof CATEGORY_STARTERS;
