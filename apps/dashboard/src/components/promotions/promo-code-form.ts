import {
  MAX_PROMO_BATCH,
  PROMO_DISCOUNT_TYPES,
  promoBatchNameSchema,
  promoBatchPrefixSchema,
  promoCodeTextSchema,
} from '@ticketpulse/contracts';
import { formatCount } from '@ticketpulse/i18n';
import { parseAmount } from '@ticketpulse/pricing';
import { z } from 'zod';

/**
 * What the promo-code form holds, for one code or for a batch, and the rules both share. The terms
 * are the same either way — the discount, which tickets it applies to, when it runs and how many
 * times it may be used — so `checkTerms` is written once and both schemas refine through it.
 */
export const FORM_ID = 'promo-code-form';
export const CONFLICT = 'Someone else changed this code. Close this and open it again.';
const LIMIT = /^([1-9][0-9]{0,6})?$/;
const LIMIT_MESSAGE = 'Enter a whole number, or leave it empty for no limit';
const WHOLE_NUMBER = /^[1-9][0-9]*$/;
export const WHOLE_PERCENT_BP = 10_000;
/** Most batches are handed out one to a person. */
export const DEFAULT_BATCH_USES = '1';

const TYPE_LABELS = { PERCENT: 'Percentage off', FIXED: 'Fixed amount off each ticket' } as const;
export const TYPE_OPTIONS = PROMO_DISCOUNT_TYPES.map((value) => ({
  value,
  label: TYPE_LABELS[value],
}));

const termsFields = {
  discountType: z.enum(PROMO_DISCOUNT_TYPES),
  value: z.string(),
  ticketTypeIds: z.array(z.string()),
  startsAt: z.string(),
  endsAt: z.string(),
  maxUses: z.string().regex(LIMIT, LIMIT_MESSAGE),
  maxPerCustomer: z.string().regex(LIMIT, LIMIT_MESSAGE),
  isActive: z.boolean(),
};

type TermsFields = z.infer<z.ZodObject<typeof termsFields>>;

export function checkTerms(
  { discountType, value, startsAt, endsAt }: TermsFields,
  context: z.RefinementCtx,
): void {
  const amount = parseAmount(value);

  if (amount === null || amount <= 0) {
    context.addIssue({ code: 'custom', path: ['value'], message: 'Enter an amount above zero' });
  } else if (discountType === 'PERCENT' && amount > WHOLE_PERCENT_BP) {
    context.addIssue({
      code: 'custom',
      path: ['value'],
      message: 'A discount can’t be more than 100%',
    });
  }

  if (startsAt && endsAt && endsAt <= startsAt) {
    context.addIssue({
      code: 'custom',
      path: ['endsAt'],
      message: 'End the code after it starts',
    });
  }
}

export const singleSchema = z
  .object({
    code: promoCodeTextSchema,
    batchName: z.string(),
    prefix: z.string(),
    quantity: z.string(),
    ...termsFields,
  })
  .superRefine(checkTerms);

export const batchSchema = z
  .object({
    code: z.string(),
    batchName: promoBatchNameSchema,
    prefix: promoBatchPrefixSchema,
    quantity: z
      .string()
      .regex(WHOLE_NUMBER, 'Enter a whole number')
      .refine((text) => Number(text) <= MAX_PROMO_BATCH, {
        message: `Generate up to ${formatCount(MAX_PROMO_BATCH)} at a time`,
      }),
    ...termsFields,
  })
  .superRefine(checkTerms);

export type FormValues = z.infer<typeof singleSchema>;

export const limitOf = (text: string) => (text === '' ? null : Number(text));
