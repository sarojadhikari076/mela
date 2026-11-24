import { zodResolver } from '@hookform/resolvers/zod';
import {
  languageOf,
  MAX_PLATES,
  PEAK_PRICE_KINDS,
  VENUE_NAME_MAX_LENGTH,
  type PeakPriceInput,
  type PeakPriceView,
} from '@mela/contracts';
import { bikramSambatMonth, parsePercent, percentFieldText } from '@mela/i18n';
import { useState } from 'react';
import { useForm, useWatch, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';
import { z } from 'zod';

import { ChoicesField } from '../../shared/choices-field';
import { useDiscardGuard } from '../../shared/discard-guard';
import { ChoiceField, FormField, FormGroup, Notice } from '../../shared/form-parts';

import { FormButtons, FormProblem } from './venue-form-parts';

type PeakWords = ReturnType<typeof useTranslations<'venue.peak'>>;

/** Baisakh to Chaitra, as the month numbers a rule keeps (decision 673). */
const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

const peakFormSchema = (t: PeakWords) =>
  z
    .object({
      name: z.string().trim().min(1, t('nameRequired')).max(VENUE_NAME_MAX_LENGTH),
      appliesTo: z.enum(PEAK_PRICE_KINDS),
      months: z.array(z.string()),
      uplift: z.string().refine((value) => (parsePercent(value) ?? 0) > 0, t('uplift')),
      minimumPlates: z
        .string()
        .regex(/^(\d{1,5})?$/, t('wholeNumber'))
        .refine((value) => value === '' || Number(value) <= MAX_PLATES, t('tooMany')),
    })
    .refine(({ appliesTo, months }) => appliesTo !== 'MONTHS' || months.length > 0, {
      path: ['months'],
      message: t('chooseMonths'),
    });

type PeakValues = z.infer<ReturnType<typeof peakFormSchema>>;

/** The form back to what the API takes: months only for a rule by month, in the year's order. */
const peakBody = (values: PeakValues): PeakPriceInput => ({
  name: values.name.trim(),
  appliesTo: values.appliesTo,
  months:
    values.appliesTo === 'MONTHS'
      ? values.months.map(Number).sort((first, second) => first - second)
      : [],
  upliftBp: parsePercent(values.uplift) ?? 0,
  minimumPlates: values.minimumPlates === '' ? null : Number(values.minimumPlates),
});

/** A peak price's fields as text, or a new rule on saait dates. */
function peakValuesOf(item: PeakPriceView | undefined): PeakValues {
  if (item === undefined) {
    return { name: '', appliesTo: 'SAAIT_DATES', months: [], uplift: '', minimumPlates: '' };
  }

  return {
    name: item.name,
    appliesTo: item.appliesTo,
    months: item.months.map(String),
    uplift: percentFieldText(item.upliftBp),
    minimumPlates: item.minimumPlates === null ? '' : String(item.minimumPlates),
  };
}

type MonthsProps = { control: Control<PeakValues> };

/** Baisakh to Chaitra, ticked in a sheet, in the reader's language. */
function Months({ control }: MonthsProps) {
  const t = useTranslations('venue.peak');
  const words = useTranslations('venueApp');
  const language = languageOf(useLocale());

  return (
    <ChoicesField
      control={control}
      description={words('monthsHint')}
      label={t('months')}
      name="months"
      options={MONTHS.map((month) => ({
        value: String(month),
        label: bikramSambatMonth(month, language),
      }))}
    />
  );
}

export type PeakFormProps = {
  /** Undefined for a new peak price. */
  item: PeakPriceView | undefined;
  /** Null once saved, else why not. */
  onSave: (body: PeakPriceInput) => Promise<string | null>;
  onRemove?: () => void;
};

/**
 * When prices rise (decision 673): on saait dates, or across Bikram Sambat months ticked from a
 * list, by a percentage on the plates and the rent, with a higher minimum where the venue keeps one:
 * what the rule covers on one card and what it does on another (decision 1080).
 */
export function PeakForm({ item, onSave, onRemove }: PeakFormProps) {
  const t = useTranslations('venue.peak');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<PeakValues>({
    resolver: zodResolver(peakFormSchema(t)),
    defaultValues: peakValuesOf(item),
  });
  useDiscardGuard(formState);
  const appliesTo = useWatch({ control, name: 'appliesTo' });
  const submit = handleSubmit(async (values) => {
    setProblem(null);
    setProblem(await onSave(peakBody(values)));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup
        footer={
          formState.errors.months?.message === undefined ? (
            t(`kindHints.${appliesTo}`)
          ) : (
            <FormProblem>{formState.errors.months.message}</FormProblem>
          )
        }
      >
        <FormField control={control} kind="itemName" label={t('name')} name="name" />
        <ChoiceField
          control={control}
          label={t('appliesTo')}
          name="appliesTo"
          options={PEAK_PRICE_KINDS.map((kind) => ({ value: kind, label: t(`kinds.${kind}`) }))}
        />
        {appliesTo === 'MONTHS' && <Months control={control} />}
      </FormGroup>
      <FormGroup>
        <FormField
          control={control}
          description={t('upliftHint')}
          kind="share"
          label={t('upliftLabel')}
          name="uplift"
        />
        <FormField
          control={control}
          description={t('minimumHint')}
          kind="count"
          label={t('minimumPlates')}
          name="minimumPlates"
        />
      </FormGroup>
      <FormButtons
        isBusy={formState.isSubmitting}
        onRemove={onRemove}
        onSave={() => {
          void submit();
        }}
        saveLabel={item === undefined ? t('add') : t('save')}
      />
    </View>
  );
}
