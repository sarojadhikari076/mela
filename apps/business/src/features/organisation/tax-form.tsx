import { zodResolver } from '@hookform/resolvers/zod';
import { taxRulesFor, toCurrencyCode, type TaxRules, type VatSettings } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Icon } from '@mela/native/ui/icon';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { calculatePrice, money, STANDARD_FEE_SCHEDULE } from '@mela/pricing';
import { Button, Description, Label, Switch } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useController, useForm, useWatch, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, Notice } from '../../shared/form-parts';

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
  currency: string;
  words: TaxWords;
};

/** The rate as a segmented choice, and what it does to a ticket's price under it. */
function RateField({ control, rules, currency, words }: RateFieldProps) {
  const t = useTranslations('orgVat');
  const {
    field: { value, onChange },
  } = useController({ control, name: 'vatRateBp' });
  const code = toCurrencyCode(currency);
  const price = EXAMPLE_PRICE_MINOR[rules.country];
  const { vatMinor } = calculatePrice({
    lines: [{ unitPriceMinor: price, quantity: 1 }],
    currency: code,
    feeMode: 'PASS_ON',
    feeSchedule: STANDARD_FEE_SCHEDULE,
    vatRateBp: Number(value),
  });

  return (
    <View className="gap-2">
      <Label>{words.rate}</Label>
      {/* A tick list rather than a segmented control, so each rate keeps its whole name. */}
      <ListCard look="inset">
        {rules.ratesBp.map((rate) => {
          const isChosen = String(rate) === value;

          return (
            <ListRow
              isSelected={isChosen}
              key={rate}
              onPress={() => {
                onChange(String(rate));
              }}
              pressOpens="action"
              title={words.rateLabel(rate)}
              trailing={
                isChosen ? (
                  <Icon name="check" size={17} tone="accent" weight="semibold" />
                ) : undefined
              }
            />
          );
        })}
      </ListCard>
      <Description>
        {t('example', {
          price: formatMoney(money(price, code)),
          vat: formatMoney(money(vatMinor, code)),
        })}
      </Description>
    </View>
  );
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
 * rules before it's sent, and shown back as it was stored.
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
  const registered = useController({ control, name: 'isRegistered' }).field;
  const isRegistered = useWatch({ control, name: 'isRegistered' });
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
      <View className="gap-2">
        <ListCard look="inset">
          <ListRow
            title={words.registeredLabel}
            trailing={
              <Switch
                accessibilityLabel={words.registeredLabel}
                isSelected={registered.value}
                onSelectedChange={registered.onChange}
              />
            }
          />
        </ListCard>
        <Description className="px-4">{words.registeredDescription}</Description>
      </View>
      {isRegistered && (
        <>
          <FormField control={control} kind="reference" label={words.number} name="vatNumber" />
          <RateField control={control} currency={currency} rules={rules} words={words} />
        </>
      )}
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
