'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  priceCardControllerCreatePeakPrice,
  priceCardControllerUpdatePeakPrice,
} from '@mela/api-client';
import {
  languageOf,
  MAX_PLATES,
  PEAK_PRICE_KINDS,
  VENUE_NAME_MAX_LENGTH,
  type PeakPriceInput,
  type PeakPriceView,
} from '@mela/contracts';
import { bikramSambatMonth } from '@mela/i18n';
import { FormTextField } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { basisPointsOf, percentOf } from '../../lib/venue-format';
import { FormMultiSelectField } from '../../shared/forms/form-multi-select-field';
import { FormRadioGroup } from '../../shared/forms/form-radio-group';
import { useVenueCall, VenueSheet } from '../../shared/forms/venue-sheet';

type PeakWords = ReturnType<typeof useTranslations<'venue.peak'>>;

/** Baisakh to Chaitra, as the month numbers a rule keeps (decision 673). */
const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

const peakFormSchema = (t: PeakWords) =>
  z
    .object({
      name: z.string().trim().min(1, t('nameRequired')).max(VENUE_NAME_MAX_LENGTH),
      appliesTo: z.enum(PEAK_PRICE_KINDS),
      months: z.array(z.string()),
      uplift: z.string().refine((value) => (basisPointsOf(value) ?? 0) > 0, t('uplift')),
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

const toBody = ({ name, appliesTo, months, uplift, minimumPlates }: PeakValues) =>
  ({
    name,
    appliesTo,
    months: appliesTo === 'MONTHS' ? months.map(Number).toSorted((a, b) => a - b) : [],
    upliftBp: basisPointsOf(uplift) ?? 0,
    minimumPlates: minimumPlates === '' ? null : Number(minimumPlates),
  }) satisfies PeakPriceInput;

export type PeakPriceSheetProps = {
  organizationId: string;
  item: PeakPriceView | undefined;
  onClose: () => void;
};

/**
 * When prices rise: on saait dates, or across Bikram Sambat months (decision 673), by a percentage
 * on the plates and the rent, with a higher minimum if the venue keeps one for those dates.
 */
export function PeakPriceSheet({ organizationId, item, onClose }: PeakPriceSheetProps) {
  const t = useTranslations('venue.peak');
  const language = languageOf(useLocale());
  const call = useVenueCall();
  const form = useForm<PeakValues>({
    resolver: zodResolver(peakFormSchema(t)),
    defaultValues: {
      name: item?.name ?? '',
      appliesTo: item?.appliesTo ?? 'SAAIT_DATES',
      months: item?.months.map(String) ?? [],
      uplift: item ? percentOf(item.upliftBp) : '',
      minimumPlates: item?.minimumPlates === null || !item ? '' : String(item.minimumPlates),
    },
    mode: 'onTouched',
  });
  const appliesTo = useWatch({ control: form.control, name: 'appliesTo' });

  function send(values: PeakValues) {
    const body = toBody(values);

    return call(() =>
      item
        ? priceCardControllerUpdatePeakPrice({
            client: browserApi,
            path: { orgId: organizationId, peakPriceId: item.id },
            body,
          })
        : priceCardControllerCreatePeakPrice({
            client: browserApi,
            path: { orgId: organizationId },
            body,
          }),
    );
  }

  return (
    <VenueSheet form={form} isNew={!item} send={send} words={t} onClose={onClose}>
      <FormTextField control={form.control} label={t('name')} name="name" />
      <FormRadioGroup
        control={form.control}
        label={t('appliesTo')}
        name="appliesTo"
        options={PEAK_PRICE_KINDS.map((kind) => ({
          value: kind,
          label: t(`kinds.${kind}`),
          description: t(`kindHints.${kind}`),
        }))}
      />
      {appliesTo === 'MONTHS' && (
        <FormMultiSelectField
          control={form.control}
          label={t('months')}
          name="months"
          options={MONTHS.map((month) => ({
            value: String(month),
            label: bikramSambatMonth(month, language),
          }))}
          placeholder={t('noMonths')}
        />
      )}
      <div className="grid grid-cols-2 gap-3">
        <FormTextField
          control={form.control}
          description={t('upliftHint')}
          inputMode="decimal"
          label={t('upliftLabel')}
          name="uplift"
        />
        <FormTextField
          control={form.control}
          description={t('minimumHint')}
          inputMode="numeric"
          isRequired={false}
          label={t('minimumPlates')}
          name="minimumPlates"
        />
      </div>
    </VenueSheet>
  );
}
