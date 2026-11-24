import { SMS_DIAL_CODES, type SmsCountry } from '@mela/contracts';
import { FormGroup, ValueRow, WideRow } from '@mela/native/ui/form-group';
import { PhoneField } from '@mela/native/ui/phone-field';
import { useState } from 'react';
import type { Control } from 'react-hook-form';
import { useTranslations } from 'use-intl';

import { FormField } from '../../shared/form-parts';

import type { SaleValues } from './sale-values';

export type BuyerFieldsProps = {
  control: Control<SaleValues>;
  /** The countries Mela can text, or none, when no SMS is offered. */
  smsCountries: readonly SmsCountry[];
  /** What texting the tickets adds for the country chosen, or null with nothing chosen yet. */
  smsFee: string | null;
};

/**
 * Who bought, to email or text them their tickets (decision 458): one group of rows, folded to a
 * single row until wanted, as most cash sales at a gate need none of it and a till stays quick
 * (decision 1080). The names, email and number are its rows once it's open.
 */
export function BuyerFields({ control, smsCountries, smsFee }: BuyerFieldsProps) {
  const t = useTranslations('boxOffice.buyer');
  const [isOpen, setIsOpen] = useState(false);

  return (
    <FormGroup>
      <ValueRow
        label={t('heading')}
        onPress={() => {
          setIsOpen((now) => !now);
        }}
        opens="menu"
        value=""
      />
      {isOpen && (
        <FormField control={control} kind="familyName" label={t('firstName')} name="firstName" />
      )}
      {isOpen && (
        <FormField control={control} kind="familyName" label={t('lastName')} name="lastName" />
      )}
      {isOpen && <FormField control={control} kind="theirEmail" label={t('email')} name="email" />}
      {isOpen && smsCountries.length > 0 && (
        // The number keeps its country code inside its own box, so it takes the row's width.
        <WideRow>
          <PhoneField
            control={control}
            countries={smsCountries.map((value) => ({
              value,
              label: t(`countries.${value}`),
              dial: SMS_DIAL_CODES[value],
            }))}
            countryName="phoneCountry"
            isOnCard
            label={smsFee === null ? t('phone') : t('phoneWithFee', { fee: smsFee })}
            name="phone"
          />
        </WideRow>
      )}
    </FormGroup>
  );
}
