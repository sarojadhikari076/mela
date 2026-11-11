import {
  MAX_PROMO_BATCH,
  PROMO_DISCOUNT_TYPES,
  promoBatchNameSchema,
  promoBatchPrefixSchema,
  promoCodeTextSchema,
} from '@mela/contracts';
import { parseAmount } from '@mela/pricing';
import type { useTranslations } from 'next-intl';
import { z } from 'zod';

/**
 * What the promo-code form holds, for one code or for a batch, and the rules both share. The terms
 * are the same either way — the discount, which tickets it applies to, when it runs and how many
 * times it may be used — so `checkTerms` is written once and both schemas refine through it.
 */
export const FORM_ID = 'promo-code-form';
const LIMIT = /^([1-9][0-9]{0,6})?$/;
const WHOLE_NUMBER = /^[1-9][0-9]*$/;
const WHOLE_PERCENT_BP = 10_000;
/** Most batches are handed out one to a person. */
export const DEFAULT_BATCH_USES = '1';

/** The `promotions.form` messages: what the form says itself, in the account's language. */
export type PromoFormWords = ReturnType<typeof useTranslations<'promotions.form'>>;

export const typeOptions = (t: PromoFormWords) =>
  PROMO_DISCOUNT_TYPES.map((value) => ({ value, label: t(`type.${value}`) }));

const termsFields = (t: PromoFormWords) => ({
  discountType: z.enum(PROMO_DISCOUNT_TYPES),
  value: z.string(),
  ticketTypeIds: z.array(z.string()),
  startsAt: z.string(),
  endsAt: z.string(),
  maxUses: z.string().regex(LIMIT, t('limit')),
  maxPerCustomer: z.string().regex(LIMIT, t('limit')),
  isActive: z.boolean(),
});

type TermsFields = z.infer<z.ZodObject<ReturnType<typeof termsFields>>>;

const checkTerms =
  (t: PromoFormWords) =>
  ({ discountType, value, startsAt, endsAt }: TermsFields, context: z.RefinementCtx): void => {
    const amount = parseAmount(value);

    if (amount === null || amount <= 0) {
      context.addIssue({ code: 'custom', path: ['value'], message: t('amountAboveZero') });
    } else if (discountType === 'PERCENT' && amount > WHOLE_PERCENT_BP) {
      context.addIssue({ code: 'custom', path: ['value'], message: t('max100') });
    }

    if (startsAt && endsAt && endsAt <= startsAt) {
      context.addIssue({ code: 'custom', path: ['endsAt'], message: t('endAfterStart') });
    }
  };

export const singleSchema = (t: PromoFormWords) =>
  z
    .object({
      code: promoCodeTextSchema,
      batchName: z.string(),
      prefix: z.string(),
      quantity: z.string(),
      ...termsFields(t),
    })
    .superRefine(checkTerms(t));

export const batchSchema = (t: PromoFormWords) =>
  z
    .object({
      code: z.string(),
      batchName: promoBatchNameSchema,
      prefix: promoBatchPrefixSchema,
      quantity: z
        .string()
        .regex(WHOLE_NUMBER, t('wholeNumber'))
        .refine((text) => Number(text) <= MAX_PROMO_BATCH, {
          message: t('upTo', { max: MAX_PROMO_BATCH }),
        }),
      ...termsFields(t),
    })
    .superRefine(checkTerms(t));

export type FormValues = z.infer<ReturnType<typeof singleSchema>>;

export const limitOf = (text: string) => (text === '' ? null : Number(text));
