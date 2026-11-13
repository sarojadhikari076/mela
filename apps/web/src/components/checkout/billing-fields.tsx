'use client';

import { MapPin } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import type { CheckoutDetails } from '@mela/contracts';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { useWatch, type Control, type UseFormSetValue } from 'react-hook-form';

import { CountryField } from './country-field';

const FIELDS = ['addressLine1', 'addressLine2', 'city', 'postcode'] as const;

export type BillingFieldsProps = {
  control: Control<CheckoutDetails>;
  setValue: UseFormSetValue<CheckoutDetails>;
  /** A buyer who gave an address before comes back to it open. */
  isOpenAtFirst: boolean;
  /** The form's own titled section, so this looks like the ones around it. */
  title: (title: string, children: ReactNode) => ReactNode;
};

/**
 * A billing address, for the buyer who wants one on their invoice (decision 599). Nobody else is
 * asked: it is four fields a ticket doesn't need, on the step where buyers give up. Closing it
 * empties it, because an address is a whole one or none.
 */
export function BillingFields({ control, setValue, isOpenAtFirst, title }: BillingFieldsProps) {
  const t = useTranslations('checkout.form');
  const [isOpen, setIsOpen] = useState(isOpenAtFirst);
  const country = useWatch({ control, name: 'country' });

  if (!isOpen) {
    return (
      <Button
        className="self-start"
        variant="ghost"
        onPress={() => {
          setIsOpen(true);
        }}
      >
        <MapPin aria-hidden />
        {t('addBilling')}
      </Button>
    );
  }

  return title(
    t('billing'),
    <>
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
      <Button
        className="self-start"
        variant="ghost"
        onPress={() => {
          for (const field of FIELDS) {
            setValue(field, '', { shouldValidate: false });
          }

          setIsOpen(false);
        }}
      >
        {t('removeBilling')}
      </Button>
    </>,
  );
}
