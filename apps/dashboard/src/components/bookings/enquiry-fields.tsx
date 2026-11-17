'use client';

import {
  BOOKING_OCCASIONS,
  BOOKING_SOURCES,
  FAMILY_NAME_MAX_LENGTH,
  MAX_PLATES,
  type BookingDetailsInput,
  type BookingOccasion,
  type BookingSource,
  type BookingView,
} from '@mela/contracts';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';
import { z } from 'zod';

import { FormRadioGroup } from '../../shared/forms/form-radio-group';
import { FormSelectField } from '../../shared/forms/form-select-field';

type EnquiryWords = ReturnType<typeof useTranslations<'bookings.enquiry'>>;

/**
 * The family as a manager takes it down from a call or chat (doc 22, P1d): a name, the number if
 * they gave one, the occasion and roughly how many guests. Occasion and source start on the
 * commonest answers, so a wedding enquiry by phone is a name and a tap.
 */
export const enquiryFormSchema = (t: EnquiryWords) =>
  z.object({
    familyName: z.string().trim().min(1, t('nameRequired')).max(FAMILY_NAME_MAX_LENGTH),
    phone: z.string().trim().max(40),
    occasion: z.enum(BOOKING_OCCASIONS),
    source: z.enum(BOOKING_SOURCES),
    guests: z
      .string()
      .trim()
      .refine((value) => value === '' || /^\d{1,4}$/.test(value), t('guestsInvalid'))
      .refine((value) => value === '' || (Number(value) >= 1 && Number(value) <= MAX_PLATES), {
        message: t('guestsInvalid'),
      }),
    notes: z.string().max(1_000),
  });

export type EnquiryValues = z.infer<ReturnType<typeof enquiryFormSchema>>;

export const NEW_ENQUIRY: EnquiryValues = {
  familyName: '',
  phone: '',
  occasion: 'WEDDING',
  source: 'CALL',
  guests: '',
  notes: '',
};

export function enquiryValuesOf(booking: BookingView): EnquiryValues {
  return {
    familyName: booking.familyName,
    phone: booking.phone ?? '',
    occasion: booking.occasion,
    source: booking.source,
    guests: booking.guests === null ? '' : String(booking.guests),
    notes: booking.notes,
  };
}

/** The family's fields as the API takes them. Every venue in P1 is in Nepal (decision 693). */
export function familyBody(values: EnquiryValues): BookingDetailsInput {
  return {
    familyName: values.familyName,
    phone: values.phone,
    country: 'NP',
    occasion: values.occasion,
    guests: values.guests === '' ? null : Number(values.guests),
    notes: values.notes,
  };
}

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
