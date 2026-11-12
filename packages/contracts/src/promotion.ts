import { z } from 'zod';

import { LARGEST_PRICE_MINOR, priceLimits, SUPPORTED_CURRENCIES } from './currency.js';
import { orNull } from './nullable.js';
import { pageQuerySchema, pageSchema, searchTextSchema } from './pagination.js';

export const PROMO_DISCOUNT_TYPES = ['PERCENT', 'FIXED'] as const;

/** Worked out by the API from the switch, the dates and the uses. Never stored. */
export const PROMO_STATES = ['ACTIVE', 'PAUSED', 'SCHEDULED', 'ENDED', 'USED_UP'] as const;

export const PROMO_CODE_MIN_LENGTH = 3;
export const PROMO_CODE_MAX_LENGTH = 32;
export const MAX_PROMO_USES = 1_000_000;
export const MAX_PROMO_BATCH = 2_000;
export const PROMO_PREFIX_MIN_LENGTH = 2;
export const PROMO_PREFIX_MAX_LENGTH = 16;
export const PROMO_BATCH_NAME_MAX_LENGTH = 60;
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

/** Everything but the code itself, shared by one code and a whole batch. */
const promoTerms = {
  discountType: z.enum(PROMO_DISCOUNT_TYPES),
  /** Basis points for a percentage, or minor units for a fixed amount off each ticket. */
  value: z.number().int().min(1).max(LARGEST_PRICE_MINOR),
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
};

type PromoTerms = z.infer<z.ZodObject<typeof promoTerms>>;

const isWithinWhole = ({ discountType, value }: PromoTerms) =>
  discountType !== 'PERCENT' || value <= WHOLE_PERCENT_BP;
/** A fixed amount off is a price, so it keeps to the currency's largest one (decision 432). */
const isWithinPrice = ({ discountType, value, currency }: PromoTerms) =>
  discountType !== 'FIXED' || value <= priceLimits(currency).maxMinor;
const endsAfterStart = ({ startsAt, endsAt }: PromoTerms) =>
  !startsAt || !endsAt || Date.parse(endsAt) > Date.parse(startsAt);
const hasRoomForEach = ({ maxUses, maxPerCustomer }: PromoTerms) =>
  maxUses === null || maxPerCustomer === null || maxPerCustomer <= maxUses;

export const promoCodeInputSchema = z
  .strictObject({ code: promoCodeTextSchema, ...promoTerms })
  .refine(isWithinWhole, { path: ['value'], message: 'A discount can’t be more than 100%' })
  .refine(isWithinPrice, { path: ['value'], message: 'Take off less than the largest price' })
  .refine(endsAfterStart, { path: ['endsAt'], message: 'End the code after it starts' })
  .refine(hasRoomForEach, {
    path: ['maxPerCustomer'],
    message: 'This can’t be more than the total uses',
  });

/** Printed first on each code, so a stack of them is easy to tell apart. */
export const promoBatchPrefixSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(PROMO_PREFIX_MIN_LENGTH, `Use at least ${String(PROMO_PREFIX_MIN_LENGTH)} characters`)
  .max(PROMO_PREFIX_MAX_LENGTH, `Use ${String(PROMO_PREFIX_MAX_LENGTH)} characters or fewer`)
  .regex(/^[A-Z0-9]+$/, 'Use letters and numbers');

export const promoBatchNameSchema = z
  .string()
  .trim()
  .min(1, 'Name this batch')
  .max(
    PROMO_BATCH_NAME_MAX_LENGTH,
    `Use ${String(PROMO_BATCH_NAME_MAX_LENGTH)} characters or fewer`,
  );

/** Many codes on the same terms. By default each works once, which is why they're unique. */
export const promoBatchInputSchema = z
  .strictObject({
    name: promoBatchNameSchema,
    prefix: promoBatchPrefixSchema,
    quantity: z
      .number()
      .int()
      .min(1, 'Generate at least one')
      .max(MAX_PROMO_BATCH, `Generate up to ${String(MAX_PROMO_BATCH)} at a time`),
    ...promoTerms,
  })
  .refine(isWithinWhole, { path: ['value'], message: 'A discount can’t be more than 100%' })
  .refine(isWithinPrice, { path: ['value'], message: 'Take off less than the largest price' })
  .refine(endsAfterStart, { path: ['endsAt'], message: 'End the codes after they start' })
  .refine(hasRoomForEach, {
    path: ['maxPerCustomer'],
    message: 'This can’t be more than the total uses',
  });

export const promoBatchStatusSchema = z.strictObject({
  name: promoBatchNameSchema,
  isActive: z.boolean(),
});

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
  /** Null for a code made by hand. */
  batchName: orNull(z.string()),
  version: z.number().int(),
});

export const promoCodeListSchema = pageSchema(promoCodeSchema);

const promoCodeFiltersSchema = z.strictObject({
  q: searchTextSchema,
  state: z.enum(PROMO_STATES).optional(),
  batch: promoBatchNameSchema.optional(),
});

export const listPromoCodesQuerySchema = pageQuerySchema.extend(promoCodeFiltersSchema.shape);

/** The same filters as the list, with no paging, because a download is the whole set. */
export const exportPromoCodesQuerySchema = promoCodeFiltersSchema;

export const promoBatchResultSchema = z.object({ name: z.string(), created: z.number().int() });

export const promoBatchListSchema = z.object({
  items: z.array(z.object({ name: z.string(), codes: z.number().int(), used: z.number().int() })),
});

export type PromoDiscountType = (typeof PROMO_DISCOUNT_TYPES)[number];
export type PromoState = (typeof PROMO_STATES)[number];
export type PromoCodeInput = z.infer<typeof promoCodeInputSchema>;
export type PromoBatchInput = z.infer<typeof promoBatchInputSchema>;
export type PromoBatchResult = z.infer<typeof promoBatchResultSchema>;
export type PromoBatchList = z.infer<typeof promoBatchListSchema>;
export type PromoBatchStatus = z.infer<typeof promoBatchStatusSchema>;
export type ExportPromoCodesQuery = z.infer<typeof exportPromoCodesQuerySchema>;
export type PromoCodeView = z.infer<typeof promoCodeSchema>;
export type PromoCodeList = z.infer<typeof promoCodeListSchema>;
export type ListPromoCodesQuery = z.infer<typeof listPromoCodesQuerySchema>;
