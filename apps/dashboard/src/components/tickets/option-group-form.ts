import {
  MAX_POOL_CAPACITY,
  priceLimits,
  OPTION_GROUP_SCOPES,
  OPTION_GROUP_TYPES,
  optionGroupInputSchema,
  type CurrencyCode,
  type OptionGroupInput,
  type OptionGroupPreset,
  type OptionGroupView,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { formatAmount, money, parseAmount } from '@mela/pricing';
import type { useTranslations } from 'next-intl';
import { z } from 'zod';

/**
 * What the option form holds, and how it turns into what the API takes. Prices are strings in the
 * form, because that is what someone types, and `toInput` is the one place they become minor units
 * — so the drawer never does arithmetic on them.
 */
export const FORM_ID = 'option-form';

/** The `options.errors` messages: what the form says itself, in the account's language. */
export type OptionFormErrorWords = ReturnType<typeof useTranslations<'options.errors'>>;

/** `choiceId`, because a field array uses `id` for its own row key. */
const choiceFormSchema = z.object({
  choiceId: z.uuid().nullable(),
  name: z.string(),
  price: z.string(),
  capacity: z.string(),
});

const baseFormSchema = z.object({
  name: z.string(),
  description: z.string(),
  type: z.enum(OPTION_GROUP_TYPES),
  scope: z.enum(OPTION_GROUP_SCOPES),
  isRequired: z.boolean(),
  isSensitive: z.boolean(),
  choices: z.array(choiceFormSchema),
});

export type OptionFormValues = z.infer<typeof baseFormSchema>;

/** Text questions have no choices, and an order has nothing for a price or stock to attach to. */
export function toInput(values: OptionFormValues, currency: CurrencyCode): OptionGroupInput {
  const { name, description, type, scope, isRequired, isSensitive } = values;
  const isPerItem = scope === 'PER_ITEM';

  return {
    name,
    description,
    type,
    scope,
    isRequired,
    isSensitive,
    choices:
      type === 'TEXT'
        ? []
        : values.choices.map(({ choiceId, name: choiceName, price, capacity }) => ({
            id: choiceId,
            name: choiceName,
            priceChangeMinor: isPerItem && price.trim() ? (parseAmount(price) ?? 0) : 0,
            currency,
            capacity: isPerItem && capacity.trim() ? Number(capacity) : null,
          })),
  };
}

const FORM_FIELDS: Record<string, string> = { priceChangeMinor: 'price' };

/**
 * The typed fields are checked here, in the event's currency (decision 432), and every other rule
 * comes from the API's own schema, whose words `useResolver` says in the account's language.
 */
export const optionFormSchema = (currency: CurrencyCode, t: OptionFormErrorWords) =>
  baseFormSchema.superRefine((values, context) => {
    const { maxMinor } = priceLimits(currency);
    const display = (amountMinor: number) => formatMoney(money(amountMinor, currency));
    let isReadable = true;
    const problem = (path: (string | number)[], message: string) => {
      context.addIssue({ code: 'custom', path, message });
    };

    if (values.type !== 'TEXT' && values.scope === 'PER_ITEM') {
      for (const [index, { price, capacity }] of values.choices.entries()) {
        const amount = price.trim() ? parseAmount(price) : 0;

        if (amount === null) {
          problem(['choices', index, 'price'], t('amount'));
          isReadable = false;
        } else if (amount > maxMinor) {
          problem(['choices', index, 'price'], t('maxPrice', { max: display(maxMinor) }));
          isReadable = false;
        }

        if (capacity.trim() && !/^\d+$/.test(capacity.trim())) {
          problem(['choices', index, 'capacity'], t('wholeNumber'));
          isReadable = false;
        } else if (Number(capacity) > MAX_POOL_CAPACITY) {
          problem(['choices', index, 'capacity'], t('maxCapacity', { max: MAX_POOL_CAPACITY }));
          isReadable = false;
        }
      }
    }

    if (!isReadable) {
      return;
    }

    for (const { path, message } of optionGroupInputSchema.safeParse(toInput(values, currency))
      .error?.issues ?? []) {
      problem(
        path.map((part) => FORM_FIELDS[String(part)] ?? (part as string | number)),
        message,
      );
    }
  });

export function toFormValues(
  group?: OptionGroupView,
  preset?: OptionGroupPreset,
): OptionFormValues {
  if (group) {
    const { name, description, type, scope, isRequired, isSensitive, choices } = group;

    return {
      name,
      description,
      type,
      scope,
      isRequired,
      isSensitive,
      choices: choices.map(({ id, name: choiceName, priceChange, stock }) => ({
        choiceId: id,
        name: choiceName,
        price: priceChange.amountMinor === 0 ? '' : formatAmount(priceChange.amountMinor),
        capacity: stock ? String(stock.capacity) : '',
      })),
    };
  }

  return {
    name: preset?.name ?? '',
    description: preset?.description ?? '',
    type: preset?.type ?? 'SINGLE_CHOICE',
    scope: preset?.scope ?? 'PER_ITEM',
    isRequired: preset?.isRequired ?? false,
    isSensitive: preset?.isSensitive ?? false,
    choices: (preset?.choices ?? ['']).map((name) => ({
      choiceId: null,
      name,
      price: '',
      capacity: '',
    })),
  };
}
