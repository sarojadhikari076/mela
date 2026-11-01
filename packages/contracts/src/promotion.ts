import { z } from 'zod';

import { MAX_PRICE_MINOR, SUPPORTED_CURRENCIES } from './catalog.js';
import { pageQuerySchema, pageSchema, searchTextSchema } from './pagination.js';

export const PROMO_DISCOUNT_TYPES = ['PERCENT', 'FIXED'] as const;

/** Worked out by the API from the switch, the dates and the uses. Never stored. */
export const PROMO_STATES = ['ACTIVE', 'PAUSED', 'SCHEDULED', 'ENDED', 'USED_UP'] as const;

export const PROMO_CODE_MIN_LENGTH = 3;
export const PROMO_CODE_MAX_LENGTH = 32;
export const MAX_PROMO_USES = 1_000_000;
const WHOLE_PERCENT_BP = 10_000;

const useLimitSchema = z.number().int().min(1).max(MAX_PROMO_USES).nullable();
const dateSchema = z.iso.datetime({ offset: true }).nullable();

/** Upper case, so SUMMER and summer can't be two codes, and a buyer's typing never matters. */
export const promoCodeTextSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(PROMO_CODE_MIN_LENGTH, `Use at least ${String(PROMO_CODE_MIN_LENGTH)} characters`)
  .max(PROMO_CODE_MAX_LENGTH, `Use ${String(PROMO_CODE_MAX_LENGTH)} characters or fewer`)
  .regex(/^[A-Z0-9_-]+$/, 'Use letters, numbers, hyphens and underscores');

export const promoCodeInputSchema = z
  .strictObject({
    code: promoCodeTextSchema,
    discountType: z.enum(PROMO_DISCOUNT_TYPES),
    /** Basis points for a percentage, or minor units for a fixed amount off each ticket. */
    value: z.number().int().min(1).max(MAX_PRICE_MINOR),
    currency: z.enum(SUPPORTED_CURRENCIES),
    /** Empty means every ticket. */
    ticketTypeIds: z
      .array(z.uuid())
      .refine((ids) => new Set(ids).size === ids.length, 'Choose each ticket once'),
    startsAt: dateSchema,
    endsAt: dateSchema,
    /** One use is one order, however many tickets it holds. */
    maxUses: useLimitSchema,
    maxPerCustomer: useLimitSchema,
    isActive: z.boolean(),
  })
  .refine(({ discountType, value }) => discountType !== 'PERCENT' || value <= WHOLE_PERCENT_BP, {
    path: ['value'],
    message: 'A discount can’t be more than 100%',
  })
  .refine(
    ({ startsAt, endsAt }) => !startsAt || !endsAt || Date.parse(endsAt) > Date.parse(startsAt),
    { path: ['endsAt'], message: 'End the code after it starts' },
  )
  .refine(
    ({ maxUses, maxPerCustomer }) =>
      maxUses === null || maxPerCustomer === null || maxPerCustomer <= maxUses,
    { path: ['maxPerCustomer'], message: 'This can’t be more than the total uses' },
  );

export const promoCodeSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  discountType: z.enum(PROMO_DISCOUNT_TYPES),
  value: z.number().int(),
  currency: z.enum(SUPPORTED_CURRENCIES),
  ticketTypeIds: z.array(z.uuid()),
  startsAt: z.iso.datetime().nullable(),
  endsAt: z.iso.datetime().nullable(),
  maxUses: z.number().int().nullable(),
  maxPerCustomer: z.number().int().nullable(),
  isActive: z.boolean(),
  used: z.number().int(),
  state: z.enum(PROMO_STATES),
  version: z.number().int(),
});

export const promoCodeListSchema = pageSchema(promoCodeSchema);

export const listPromoCodesQuerySchema = pageQuerySchema.extend({
  q: searchTextSchema,
  state: z.enum(PROMO_STATES).optional(),
});

export type PromoDiscountType = (typeof PROMO_DISCOUNT_TYPES)[number];
export type PromoState = (typeof PROMO_STATES)[number];
export type PromoCodeInput = z.infer<typeof promoCodeInputSchema>;
export type PromoCodeView = z.infer<typeof promoCodeSchema>;
export type PromoCodeList = z.infer<typeof promoCodeListSchema>;
export type ListPromoCodesQuery = z.infer<typeof listPromoCodesQuerySchema>;
