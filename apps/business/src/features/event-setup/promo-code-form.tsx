import {
  PROMO_DISCOUNT_TYPES,
  promoCodeInputSchema,
  type CurrencyCode,
  type PromoCodeView,
  type TicketTypeView,
} from '@mela/contracts';
import { currencySymbol } from '@mela/i18n';
import { FormGroup, SwitchRow, WideRow } from '@mela/native/ui/form-group';
import { Segment } from '@mela/native/ui/segment';
import { parseAmount } from '@mela/pricing';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useController, useForm, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import type { z } from 'zod';

import { amountText, countOf } from '../../shared/amount-text';
import { ChoicesField } from '../../shared/choices-field';
import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, Notice } from '../../shared/form-parts';
import { ZonedWhenField } from '../../shared/zoned-when-field';

export type PromoCodeInput = z.output<typeof promoCodeInputSchema>;

type PromoValues = {
  code: string;
  discountType: PromoCodeInput['discountType'];
  value: string;
  ticketTypeIds: string[];
  startsAt: string | null;
  endsAt: string | null;
  maxUses: string;
  maxPerCustomer: string;
  isActive: boolean;
};

export type PromoCodeFormProps = {
  /** The code to change, or undefined for a new one. */
  code: PromoCodeView | undefined;
  currency: CurrencyCode;
  timeZone: string;
  tickets: readonly TicketTypeView[];
  /** Null once saved. */
  onSave: (input: PromoCodeInput) => Promise<string | null>;
};

/** A percentage is kept in basis points (2500 is 25%); an amount in minor units. */
const valueText = ({ discountType, value }: PromoCodeView) =>
  discountType === 'PERCENT' ? String(value / 100) : amountText(value);

/** A new code takes a percentage off every ticket, with no limits, and works at once. */
const NEW_CODE: PromoValues = {
  code: '',
  discountType: 'PERCENT',
  value: '',
  ticketTypeIds: [],
  startsAt: null,
  endsAt: null,
  maxUses: '',
  maxPerCustomer: '',
  isActive: true,
};

const countText = (count: number | null) => (count === null ? '' : String(count));

const valuesOf = (code: PromoCodeView | undefined): PromoValues =>
  code === undefined
    ? NEW_CODE
    : {
        code: code.code,
        discountType: code.discountType,
        value: valueText(code),
        ticketTypeIds: [...code.ticketTypeIds],
        startsAt: code.startsAt,
        endsAt: code.endsAt,
        maxUses: countText(code.maxUses),
        maxPerCustomer: countText(code.maxPerCustomer),
        isActive: code.isActive,
      };

/** What a field holds as the API's value: a percentage in basis points, an amount in minor units. */
function valueOf({ discountType, value }: PromoValues): number {
  if (discountType === 'PERCENT') {
    const percent = Number(value.trim());

    return Number.isFinite(percent) && value.trim() !== '' ? Math.round(percent * 100) : 0;
  }

  return parseAmount(value) ?? 0;
}

type PartProps = { control: Control<PromoValues>; isLocked: boolean; currency: CurrencyCode };

/** What it takes off: a percentage or an amount from each ticket, as one group (decision 1080). */
function DiscountPart({ control, isLocked, currency }: PartProps) {
  const t = useTranslations('promotions');
  const words = useTranslations('eventSetup');
  const type = useController({ control, name: 'discountType' });
  const isPercent = type.field.value === 'PERCENT';
  const symbol = currencySymbol(currency);

  return (
    <FormGroup title={t('terms.discount')}>
      <WideRow>
        <Segment
          label={t('terms.discount')}
          onChange={(next) => {
            if (!isLocked) {
              type.field.onChange(next);
            }
          }}
          // A word each, as the web's "Fixed amount off each ticket" wrapped in half a phone's width;
          // the field under it says the rest.
          options={PROMO_DISCOUNT_TYPES.map((value) => ({
            value,
            label: words(`discountTypes.${value}`),
          }))}
          value={type.field.value}
        />
      </WideRow>
      <FormField
        control={control}
        isDisabled={isLocked}
        kind="amount"
        label={isPercent ? t('terms.percentOff') : t('terms.amountOff', { symbol })}
        name="value"
        // A currency goes before an amount; a percentage is said in the label, not before it.
        prefix={isPercent ? undefined : symbol}
      />
    </FormGroup>
  );
}

type UsePartProps = { control: Control<PromoValues>; timeZone: string };

/**
 * When it works and how often: its window, its uses in all and per customer in one group, and on or
 * paused in another (decision 1080).
 */
function UsePart({ control, timeZone }: UsePartProps) {
  const t = useTranslations('promotions.terms');
  const empty = useTranslations('eventSetup.whenEmpty');
  const starts = useController({ control, name: 'startsAt' });
  const ends = useController({ control, name: 'endsAt' });

  return (
    <>
      <FormGroup>
        <ZonedWhenField
          canClear
          label={t('starts')}
          onChange={starts.field.onChange}
          placeholder={empty('promoStart')}
          timeZone={timeZone}
          value={starts.field.value}
        />
        <ZonedWhenField
          canClear
          error={ends.fieldState.error?.message}
          label={t('ends')}
          onChange={ends.field.onChange}
          placeholder={empty('promoEnd')}
          timeZone={timeZone}
          value={ends.field.value}
        />
        <FormField
          control={control}
          description={t('usesHint')}
          kind="count"
          label={t('totalUses')}
          name="maxUses"
        />
        <FormField
          control={control}
          description={t('perCustomerHint')}
          kind="count"
          label={t('perCustomer')}
          name="maxPerCustomer"
        />
      </FormGroup>
      <FormGroup>
        <ActiveRow control={control} />
      </FormGroup>
    </>
  );
}

type ActiveRowProps = { control: Control<PromoValues> };

/** On or paused, as a row of its own group. */
function ActiveRow({ control }: ActiveRowProps) {
  const t = useTranslations('promotions.terms');
  const active = useController({ control, name: 'isActive' });

  return (
    <SwitchRow
      description={t('activeHint')}
      label={t('active')}
      onChange={active.field.onChange}
      value={active.field.value}
    />
  );
}

/** The form's fields, by the API's field each feeds, to say a refusal where it belongs. */
const FIELDS = new Set<keyof PromoValues>(['code', 'value', 'endsAt', 'maxUses', 'maxPerCustomer']);

/**
 * A promo code (decision 1023), the web's on a phone: what buyers type, what it takes off and from
 * which tickets, when it works and how often, in groups of rows (decision 1080). Once used, its
 * code and discount are locked, as on the web. The API's own rules check it.
 */
export function PromoCodeForm({ code, currency, timeZone, tickets, onSave }: PromoCodeFormProps) {
  const t = useTranslations('promotions');
  const [problem, setProblem] = useState<string | null>(null);
  const isLocked = code !== undefined && code.used > 0;
  const { control, handleSubmit, formState, setError } = useForm<PromoValues>({
    defaultValues: valuesOf(code),
  });
  useDiscardGuard(formState);
  const submit = handleSubmit(async (values) => {
    setProblem(null);

    const parsed = promoCodeInputSchema.safeParse({
      code: values.code,
      discountType: values.discountType,
      value: valueOf(values),
      currency,
      ticketTypeIds: values.ticketTypeIds,
      startsAt: values.startsAt,
      endsAt: values.endsAt,
      maxUses: countOf(values.maxUses),
      maxPerCustomer: countOf(values.maxPerCustomer),
      isActive: values.isActive,
    });

    if (!parsed.success) {
      for (const { path, message } of parsed.error.issues) {
        const field = String(path[0]) as keyof PromoValues;

        if (FIELDS.has(field)) {
          setError(field, { message });
        } else {
          setProblem(message);
        }
      }

      return;
    }

    setProblem(await onSave(parsed.data));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      {isLocked && <Notice status="warning" title={t('drawer.locked')} />}
      <FormGroup footer={t('drawer.codeHint')}>
        <FormField
          autoFocus={code === undefined}
          control={control}
          isDisabled={isLocked}
          kind="reference"
          label={t('drawer.code')}
          name="code"
        />
        {tickets.length > 0 && (
          <ChoicesField
            control={control}
            label={t('terms.appliesTo')}
            name="ticketTypeIds"
            noneLabel={t('terms.everyTicket')}
            options={tickets.map(({ id, name }) => ({ value: id, label: name }))}
          />
        )}
      </FormGroup>
      <DiscountPart control={control} currency={currency} isLocked={isLocked} />
      <UsePart control={control} timeZone={timeZone} />
      <Button
        isDisabled={formState.isSubmitting || (code !== undefined && !formState.isDirty)}
        onPress={() => {
          void submit();
        }}
      >
        {code ? t('drawer.saveChanges') : t('add')}
      </Button>
    </View>
  );
}
