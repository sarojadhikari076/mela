'use client';

import {
  BOOKING_OCCASIONS,
  BOOKING_SOURCES,
  type BookingOccasion,
  type BookingSource,
  type EnquiryValues,
} from '@mela/contracts';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';

import { FormRadioGroup } from '../../shared/forms/form-radio-group';
import { FormSelectField } from '../../shared/forms/form-select-field';

export type EnquiryFieldsProps = {
  control: Control<EnquiryValues>;
  /** A booking's details are changed without saying again how they first got in touch. */
  withSource?: boolean;
};

export function EnquiryFields({ control, withSource = true }: EnquiryFieldsProps) {
  const t = useTranslations('bookings');
  const occasions = BOOKING_OCCASIONS.map((value: BookingOccasion) => ({
    value,
    label: t(`occasion.${value}`),
  }));
  const sources = BOOKING_SOURCES.map((value: BookingSource) => ({
    value,
    label: t(`source.${value}`),
  }));

  return (
    <>
      <FormTextField
        autoComplete="off"
        control={control}
        description={t('enquiry.familyNameHint')}
        label={t('enquiry.familyName')}
        name="familyName"
      />
      <FormTextField
        autoComplete="off"
        control={control}
        description={t('enquiry.phoneHint')}
        inputMode="tel"
        isRequired={false}
        label={t('enquiry.phone')}
        name="phone"
        type="tel"
      />
      <div className="grid grid-cols-2 gap-3">
        <FormSelectField
          control={control}
          label={t('enquiry.occasion')}
          name="occasion"
          options={occasions}
        />
        <FormTextField
          control={control}
          inputMode="numeric"
          isRequired={false}
          label={t('enquiry.guests')}
          name="guests"
        />
      </div>
      {withSource && (
        <FormRadioGroup
          control={control}
          label={t('enquiry.source')}
          name="source"
          options={sources}
          orientation="horizontal"
        />
      )}
      <FormTextField
        multiline
        control={control}
        isRequired={false}
        label={t('enquiry.notes')}
        name="notes"
        rows={2}
      />
    </>
  );
}
