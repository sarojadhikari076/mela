import { z } from 'zod';

export const FEE_MODES = ['ABSORB', 'PASS_ON'] as const;
export const TICKET_KINDS = ['PAID', 'FREE', 'DONATION'] as const;
export const SUPPORTED_CURRENCIES = ['GBP'] as const;

/** Stripe's minimum charge is lower, but a cheaper paid ticket would be mostly fees. */
export const MIN_PAID_PRICE_MINOR = 50;
export const MAX_PRICE_MINOR = 1_000_000;
export const MAX_POOL_CAPACITY = 1_000_000;
export const MAX_POOLS_PER_TICKET_TYPE = 10;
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

export const ticketTypeInputSchema = z
  .strictObject({
    name: nameSchema,
    description: z.string().trim().max(DESCRIPTION_MAX_LENGTH),
    kind: z.enum(TICKET_KINDS),
    /** The price, or the smallest amount accepted for a donation ticket. */
    priceMinor: z.number().int().min(0).max(MAX_PRICE_MINOR),
    currency: z.enum(SUPPORTED_CURRENCIES),
    poolIds: z
      .array(z.uuid())
      .min(1, 'Choose at least one capacity pool')
      .max(MAX_POOLS_PER_TICKET_TYPE)
      .refine((ids) => new Set(ids).size === ids.length, 'Choose each pool once'),
  })
  .refine(({ kind, priceMinor }) => kind !== 'FREE' || priceMinor === 0, {
    path: ['priceMinor'],
    message: 'A free ticket has no price',
  })
  .refine(({ kind, priceMinor }) => kind !== 'PAID' || priceMinor >= MIN_PAID_PRICE_MINOR, {
    path: ['priceMinor'],
    message: 'Charge at least the minimum price',
  });

export const ticketTypeSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string(),
  kind: z.enum(TICKET_KINDS),
  price: moneySchema,
  poolIds: z.array(z.uuid()),
  /** Calculated by the API. The all-in price is what a buyer sees first. */
  buyerPays: moneySchema,
  organiserReceives: moneySchema,
  version: z.number().int(),
});

export const ticketTypeListSchema = z.object({ items: z.array(ticketTypeSchema) });

export type PoolInput = z.infer<typeof poolInputSchema>;
export type PoolView = z.infer<typeof poolSchema>;
export type PoolList = z.infer<typeof poolListSchema>;
export type TicketTypeInput = z.infer<typeof ticketTypeInputSchema>;
export type TicketTypeView = z.infer<typeof ticketTypeSchema>;
export type TicketTypeList = z.infer<typeof ticketTypeListSchema>;
export type TicketKind = (typeof TICKET_KINDS)[number];
