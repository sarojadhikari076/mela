import { zodResolver } from '@hookform/resolvers/zod';
import { taxRulesFor, toCurrencyCode, type TaxRules, type VatSettings } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { calculatePrice, money, STANDARD_FEE_SCHEDULE } from '@mela/pricing';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm, useWatch, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { useDiscardGuard } from '../../shared/discard-guard';
import { ChoiceField, FormField, FormGroup, Notice } from '../../shared/form-parts';
import { SwitchField } from '../../shared/switch-field';

/** A ticket's price in the example under the rate: £24, or Rs 1,500. */
const EXAMPLE_PRICE_MINOR: Record<TaxRules['country'], number> = {
  UK: 2400,
  NEPAL: 150_000,
  OTHER: 2400,
};

/** Checked as the API will, by the organisation's own country's rules (decision 467). */
function formSchemaFor(rules: TaxRules) {
  return z
    .object({ isRegistered: z.boolean(), vatNumber: z.string(), vatRateBp: z.string() })
    .superRefine(({ isRegistered, vatNumber }, context) => {
      if (isRegistered && !rules.pattern.test(rules.normalise(vatNumber))) {
        context.addIssue({ code: 'custom', path: ['vatNumber'], message: rules.message });
      }
    });
}

type TaxValues = z.infer<ReturnType<typeof formSchemaFor>>;

function toValues({ vatNumber, vatRateBp }: VatSettings, rules: TaxRules): TaxValues {
  return {
    isRegistered: vatNumber !== null,
    vatNumber: vatNumber ?? '',
    vatRateBp: String(vatNumber === null ? rules.ratesBp[0] : vatRateBp),
  };
}

function toInput({ isRegistered, vatNumber, vatRateBp }: TaxValues, rules: TaxRules): VatSettings {
  const rate = rules.ratesBp.find((candidate) => String(candidate) === vatRateBp);

  return isRegistered
    ? { vatNumber: rules.normalise(vatNumber), vatRateBp: rate ?? rules.ratesBp[0] }
    : { vatNumber: null, vatRateBp: 0 };
}

/** The UK's words, or Nepal's, where the number is a PAN and 0% means a PAN alone. */
function useTaxWords(rules: TaxRules) {
  const t = useTranslations('orgVat');
  const n = useTranslations('orgVat.nepal');
  const isNepal = rules.country === 'NEPAL';

  return {
    summary: ({ vatNumber, vatRateBp }: VatSettings) => {
      if (vatNumber === null) {
        return isNepal ? n('notRegistered') : t('notRegistered');
      }

      if (isNepal) {
        return vatRateBp > 0
          ? n('registeredVat', { number: vatNumber })
          : n('registeredPan', { number: vatNumber });
      }

      return t('registered', { number: vatNumber, rate: vatRateBp / 100 });
    },
    registeredLabel: isNepal ? n('registeredLabel') : t('registeredLabel'),
    registeredDescription: isNepal ? n('registeredDescription') : t('registeredDescription'),
    number: isNepal ? n('number') : t('number'),
    rate: isNepal ? n('rate') : t('rate'),
    rateLabel: (rate: number) => {
      if (isNepal) {
        return rate > 0 ? n('rates.1300') : n('rates.0');
      }

      return rate === 2000 ? t('rates.2000') : rate === 500 ? t('rates.500') : t('rates.0');
    },
    saved: isNepal ? n('saved') : t('saved'),
  };
}

type TaxWords = ReturnType<typeof useTaxWords>;

type RateFieldProps = {
  control: Control<TaxValues>;
  rules: TaxRules;
  words: TaxWords;
};

/** The rate, each rate keeping its whole name: a menu row of the group (decision 1080). */
function RateField({ control, rules, words }: RateFieldProps) {
  return (
    <ChoiceField
      control={control}
      label={words.rate}
      name="vatRateBp"
      options={rules.ratesBp.map((rate) => ({ value: String(rate), label: words.rateLabel(rate) }))}
    />
  );
}

/** What the chosen rate does to a ticket's price, as the group's footnote. */
function useExample(control: Control<TaxValues>, rules: TaxRules, currency: string): string {
  const t = useTranslations('orgVat');
  const rate = useWatch({ control, name: 'vatRateBp' });
  const code = toCurrencyCode(currency);
  const price = EXAMPLE_PRICE_MINOR[rules.country];
  const { vatMinor } = calculatePrice({
    lines: [{ unitPriceMinor: price, quantity: 1 }],
    currency: code,
    feeMode: 'PASS_ON',
    feeSchedule: STANDARD_FEE_SCHEDULE,
    vatRateBp: Number(rate),
  });

  return t('example', {
    price: formatMoney(money(price, code)),
    vat: formatMoney(money(vatMinor, code)),
  });
}

export type TaxFormProps = {
  currency: string;
  settings: VatSettings;
  canEdit: boolean;
  /** The stored settings, as the API normalised them; or why not. */
  onSave: (settings: VatSettings) => Promise<{ saved: VatSettings } | { problem: string }>;
};

/**
 * Settings › Organisation › Tax (decision 1026): VAT in the UK's terms, or a PAN and VAT in Nepal's
 * (decisions 467 and 572), as the dashboard's form. The number is checked by the country's own
 * rules before it's sent, and shown back as it was stored. One group of rows, the rate a menu
 * with its example under (decision 1080).
 */
export function TaxForm({ currency, settings, canEdit, onSave }: TaxFormProps) {
  const t = useTranslations('orgVat');
  const rules = taxRulesFor(currency);
  const words = useTaxWords(rules);
  const [problem, setProblem] = useState<string | null>(null);
  const resolver = useMemo(() => zodResolver(formSchemaFor(rules)), [rules]);
  const { control, handleSubmit, formState, reset } = useForm<TaxValues>({
    resolver,
    defaultValues: toValues(settings, rules),
  });
  useDiscardGuard(formState);
  const isRegistered = useWatch({ control, name: 'isRegistered' });
  const example = useExample(control, rules, currency);
  const submit = handleSubmit(async (values) => {
    setProblem(null);

    const answer = await onSave(toInput(values, rules));

    if ('saved' in answer) {
      reset(toValues(answer.saved, rules));
    } else {
      setProblem(answer.problem);
    }
  });

  if (!canEdit) {
    return (
      <ListCard look="inset">
        <ListRow
          subtitle={t('ownersOnly')}
          subtitleLines={2}
          title={words.summary(settings)}
          titleLines={2}
        />
      </ListCard>
    );
  }

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup footer={isRegistered ? example : undefined}>
        <SwitchField
          control={control}
          description={words.registeredDescription}
          label={words.registeredLabel}
          name="isRegistered"
        />
        {isRegistered && (
          <FormField control={control} kind="reference" label={words.number} name="vatNumber" />
        )}
        {isRegistered && <RateField control={control} rules={rules} words={words} />}
      </FormGroup>
      <Button
        isDisabled={formState.isSubmitting || !formState.isDirty}
        onPress={() => {
          void submit();
        }}
      >
        {t('save')}
      </Button>
    </View>
  );
}
