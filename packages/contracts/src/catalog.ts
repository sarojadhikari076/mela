import { z } from 'zod';

import { LARGEST_PRICE_MINOR, priceLimits, SUPPORTED_CURRENCIES } from './currency.js';

export const FEE_MODES = ['ABSORB', 'PASS_ON'] as const;
export const TICKET_KINDS = ['PAID', 'FREE', 'DONATION'] as const;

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

export const OPTION_GROUP_TYPES = ['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TEXT'] as const;
/** Whether each item in the basket is asked, or the whole order once. */
export const OPTION_GROUP_SCOPES = ['PER_ITEM', 'PER_ORDER'] as const;

/** Stripe's minimum charge is lower, but a cheaper paid ticket would be mostly fees. */
export const MAX_POOL_CAPACITY = 1_000_000;
export const MAX_POOLS_PER_TICKET_TYPE = 10;
export const MAX_CATEGORIES_PER_EVENT = 30;
export const MAX_OPTION_GROUPS_PER_EVENT = 50;
export const MAX_CHOICES_PER_OPTION_GROUP = 50;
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

export const moneySchema = z.object({
  amountMinor: z.number().int(),
  currency: z.enum(SUPPORTED_CURRENCIES),
});

/**
 * Which currency a total across events answers in (decision 431). Left out, it is the one with the
 * most orders, so a single-currency organiser never has to choose.
 */
export const currencyQuerySchema = z.strictObject({
  currency: z.enum(SUPPORTED_CURRENCIES).optional(),
});

/**
 * What a total across events says about its currency: the one every amount in it is in, and every
 * currency with sales, most orders first. A screen offers a choice only when there are several.
 */
export const currencyChoiceShape = {
  currency: z.enum(SUPPORTED_CURRENCIES),
  currencies: z.array(z.enum(SUPPORTED_CURRENCIES)),
};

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
  /** Set aside for box office sellers to sell, which nobody else can buy (decision 457). */
  allocated: z.number().int(),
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
    priceMinor: z.number().int().min(0).max(LARGEST_PRICE_MINOR),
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
    optionGroupIds: z
      .array(z.uuid())
      .max(MAX_OPTION_GROUPS_PER_EVENT)
      .refine((ids) => new Set(ids).size === ids.length, 'Choose each option once'),
    imageId: z.uuid().nullable(),
  })
  .refine(({ kind, priceMinor }) => kind !== 'FREE' || priceMinor === 0, {
    path: ['priceMinor'],
    message: 'A free ticket has no price',
  })
  .refine(
    ({ kind, priceMinor, currency }) =>
      kind !== 'PAID' || priceMinor >= priceLimits(currency).minPaidMinor,
    { path: ['priceMinor'], message: 'Charge at least the minimum price' },
  )
  .refine(({ priceMinor, currency }) => priceMinor <= priceLimits(currency).maxMinor, {
    path: ['priceMinor'],
    message: 'Use a lower price',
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
  /** Set aside for box office sellers (decision 457). */
  allocated: z.number().int(),
  available: z.number().int(),
});

/** How much of an option's choice is left. A choice is never set aside for a seller. */
const choiceStockSchema = ticketStockSchema.omit({ allocated: true });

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
  optionGroupIds: z.array(z.uuid()),
  imageId: z.uuid().nullable(),
  imageUrl: z.url().nullable(),
  /** Calculated by the API. The all-in price is what a buyer sees first. */
  buyerPays: moneySchema,
  organiserReceives: moneySchema,
  version: z.number().int(),
});

/** In board order: by category, then by position within it. */
export const ticketTypeListSchema = z.object({ items: z.array(ticketTypeSchema) });

export const optionChoiceInputSchema = z
  .strictObject({
    /** Null for a new choice. Sending the id keeps the choice's stock when the group is saved. */
    id: z.uuid().nullable(),
    name: nameSchema,
    /** Added to the item's price. Discounts belong to promo codes, so it's never negative. */
    priceChangeMinor: z.number().int().min(0).max(LARGEST_PRICE_MINOR),
    currency: z.enum(SUPPORTED_CURRENCIES),
    /** How many can be chosen across every ticket that offers it. Null means no limit. */
    capacity: z.number().int().min(0).max(MAX_POOL_CAPACITY).nullable(),
  })
  .refine(
    ({ priceChangeMinor: amount, currency }) =>
      amount === 0 || amount >= priceLimits(currency).minPaidMinor,
    { path: ['priceChangeMinor'], message: 'Charge nothing, or at least the minimum price' },
  )
  .refine(({ priceChangeMinor: amount, currency }) => amount <= priceLimits(currency).maxMinor, {
    path: ['priceChangeMinor'],
    message: 'Use a lower price',
  });

export const optionGroupInputSchema = z
  .strictObject({
    name: nameSchema,
    description: z.string().trim().max(DESCRIPTION_MAX_LENGTH),
    type: z.enum(OPTION_GROUP_TYPES),
    scope: z.enum(OPTION_GROUP_SCOPES),
    isRequired: z.boolean(),
    /** Answers can be health data, such as access needs. See doc 09. */
    isSensitive: z.boolean(),
    choices: z.array(optionChoiceInputSchema).max(MAX_CHOICES_PER_OPTION_GROUP),
  })
  .refine(({ type, choices }) => (type === 'TEXT') === (choices.length === 0), {
    path: ['choices'],
    message: 'Add a choice, or let buyers type an answer',
  })
  .refine(
    ({ choices }) => new Set(choices.map(({ name }) => name.toLowerCase())).size === choices.length,
    { path: ['choices'], message: 'Give each choice its own name' },
  )
  // An order has no item for a price or stock to attach to, and fees are charged per ticket.
  .refine(
    ({ scope, choices }) =>
      scope === 'PER_ITEM' ||
      choices.every(
        ({ priceChangeMinor, capacity }) => priceChangeMinor === 0 && capacity === null,
      ),
    { path: ['scope'], message: 'Only options asked per ticket can have a price or stock' },
  )
  // Otherwise the real lowest price would be above the headline. See rule 7 in doc 00.
  .refine(
    ({ type, isRequired, choices }) =>
      type === 'TEXT' ||
      !isRequired ||
      choices.some(({ priceChangeMinor }) => priceChangeMinor === 0),
    { path: ['choices'], message: 'A required option needs a choice with no extra cost' },
  );

export const optionChoiceSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  priceChange: moneySchema,
  /** Null means no limit. */
  stock: choiceStockSchema.nullable(),
});

export const optionGroupSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string(),
  type: z.enum(OPTION_GROUP_TYPES),
  scope: z.enum(OPTION_GROUP_SCOPES),
  isRequired: z.boolean(),
  isSensitive: z.boolean(),
  choices: z.array(optionChoiceSchema),
  /** The tickets that ask this. */
  ticketTypeIds: z.array(z.uuid()),
  version: z.number().int(),
});

export const optionGroupListSchema = z.object({ items: z.array(optionGroupSchema) });

export type OptionGroupPreset = {
  label: string;
  name: string;
  description: string;
  type: (typeof OPTION_GROUP_TYPES)[number];
  scope: (typeof OPTION_GROUP_SCOPES)[number];
  isRequired: boolean;
  isSensitive: boolean;
  choices: readonly string[];
};

/** Fill the editor, so an organiser sees and can change what they're about to ask. */
export const OPTION_GROUP_PRESETS = [
  {
    label: 'T-shirt size',
    name: 'T-shirt size',
    description: '',
    type: 'SINGLE_CHOICE',
    scope: 'PER_ITEM',
    isRequired: true,
    isSensitive: false,
    choices: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
  },
  {
    label: 'Access requirements',
    name: 'Access requirements',
    description: 'Tell us what you need, so we can plan for it.',
    type: 'MULTIPLE_CHOICE',
    scope: 'PER_ITEM',
    isRequired: false,
    isSensitive: true,
    choices: [
      'Wheelchair space',
      'Step-free route',
      'Hearing loop',
      'British Sign Language interpreter',
      'Assistance dog',
    ],
  },
  {
    label: 'Dietary needs',
    name: 'Dietary needs',
    description: '',
    type: 'MULTIPLE_CHOICE',
    scope: 'PER_ITEM',
    isRequired: false,
    isSensitive: true,
    choices: ['Vegetarian', 'Vegan', 'Halal', 'Kosher', 'Gluten free', 'Dairy free', 'Nut allergy'],
  },
  {
    label: 'Vehicle registration',
    name: 'Vehicle registration',
    description: '',
    type: 'TEXT',
    scope: 'PER_ITEM',
    isRequired: true,
    isSensitive: false,
    choices: [],
  },
] as const satisfies readonly OptionGroupPreset[];

/** What buyers can browse. Add-ons appear once a ticket is chosen, and unlisted ones need a link. */
export function isPubliclyListed({
  status,
  saleMode,
  visibility,
  salesState,
}: Pick<TicketTypeView, 'status' | 'saleMode' | 'visibility' | 'salesState'>): boolean {
  if (status === 'ARCHIVED' || status === 'DRAFT' || saleMode !== 'STANDALONE') {
    return false;
  }

  return isVisibleToBuyers(visibility, salesState);
}

/** Offered beside the tickets a buyer has chosen, on the same terms as a listed ticket. */
export function isOfferedAddOn({
  status,
  saleMode,
  visibility,
  salesState,
}: Pick<TicketTypeView, 'status' | 'saleMode' | 'visibility' | 'salesState'>): boolean {
  if (status === 'ARCHIVED' || status === 'DRAFT' || saleMode !== 'ADD_ON') {
    return false;
  }

  return isVisibleToBuyers(visibility, salesState);
}

function isVisibleToBuyers(
  visibility: TicketTypeView['visibility'],
  salesState: TicketTypeView['salesState'],
): boolean {
  return visibility === 'HIDDEN_WHEN_UNAVAILABLE'
    ? salesState !== 'SOLD_OUT' && salesState !== 'ENDED'
    : visibility === 'PUBLIC';
}

export type PoolInput = z.infer<typeof poolInputSchema>;
export type PoolView = z.infer<typeof poolSchema>;
export type PoolList = z.infer<typeof poolListSchema>;
export type TicketTypeInput = z.infer<typeof ticketTypeInputSchema>;
export type TicketTypeView = z.infer<typeof ticketTypeSchema>;
export type TicketTypeList = z.infer<typeof ticketTypeListSchema>;
export type TicketKind = (typeof TICKET_KINDS)[number];
export type TicketItemType = (typeof TICKET_ITEM_TYPES)[number];
export type TicketSaleMode = (typeof TICKET_SALE_MODES)[number];
export type TicketStatus = (typeof TICKET_STATUSES)[number];
export type TicketVisibility = (typeof TICKET_VISIBILITIES)[number];
export type TicketSalesState = (typeof TICKET_SALES_STATES)[number];
export type TicketStock = z.infer<typeof ticketStockSchema>;
export type ChoiceStock = z.infer<typeof choiceStockSchema>;
export type TicketMove = z.infer<typeof ticketMoveSchema>;
export type TicketBoardOrder = z.infer<typeof ticketBoardOrderSchema>;
export type CategoryInput = z.infer<typeof categoryInputSchema>;
export type CategoryView = z.infer<typeof categorySchema>;
export type CategoryList = z.infer<typeof categoryListSchema>;
export type CategoryOrder = z.infer<typeof categoryOrderSchema>;
export type CategoryStarter = keyof typeof CATEGORY_STARTERS;
export type OptionGroupType = (typeof OPTION_GROUP_TYPES)[number];
export type OptionGroupScope = (typeof OPTION_GROUP_SCOPES)[number];
export type OptionChoiceInput = z.infer<typeof optionChoiceInputSchema>;
export type OptionGroupInput = z.infer<typeof optionGroupInputSchema>;
export type OptionGroupView = z.infer<typeof optionGroupSchema>;
export type OptionGroupList = z.infer<typeof optionGroupListSchema>;
