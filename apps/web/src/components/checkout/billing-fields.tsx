'use client';

import type { CheckoutDetails } from '@mela/contracts';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useWatch, type Control } from 'react-hook-form';

import { CountryField } from './country-field';

/** What a buyer who takes the address back out leaves empty: an address is a whole one or none. */
export const BILLING_FIELDS = ['addressLine1', 'addressLine2', 'city', 'postcode'] as const;

export type BillingFieldsProps = { control: Control<CheckoutDetails> };

/**
 * A billing address, for the buyer who wants one on their invoice (decision 599). Nobody else is
 * asked: it is four fields a ticket doesn't need, on the step where buyers give up, so it waits
 * behind More options (decision 861).
 */
export function BillingFields({ control }: BillingFieldsProps) {
  const t = useTranslations('checkout.form');
  const country = useWatch({ control, name: 'country' });

  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="sr-only">{t('billing')}</legend>
      <CountryField control={control} name="country" />
      <FormTextField
        autoComplete="address-line1"
        control={control}
        label={t('address')}
        name="addressLine1"
      />
      <FormTextField
        autoComplete="address-line2"
        control={control}
        isRequired={false}
        label={t('addressLine2')}
        name="addressLine2"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormTextField
          autoComplete="address-level2"
          control={control}
          label={t('city')}
          name="city"
        />
        <FormTextField
          autoComplete="postal-code"
          control={control}
          isRequired={country === 'GB'}
          label={t('postcode')}
          name="postcode"
        />
      </div>
    </fieldset>
  );
}
