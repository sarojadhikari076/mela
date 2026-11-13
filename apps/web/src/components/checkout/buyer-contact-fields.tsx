'use client';

import { Button } from '@heroui/react';
import { suggestEmail, type CheckoutDetails, type CheckoutView } from '@mela/contracts';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useWatch, type Control, type UseFormSetValue } from 'react-hook-form';

import { PhoneCountrySelect } from '../phone-country-select';

import { SmsTicketsField } from './sms-tickets-field';

export type BuyerContactFieldsProps = {
  checkout: CheckoutView;
  token: string;
  control: Control<CheckoutDetails>;
  setValue: UseFormSetValue<CheckoutDetails>;
  /** The number the buyer has proved, as the API keeps it, or null. */
  provedNumber: string | null;
  onProved: (provedNumber: string | null) => void;
};

/**
 * Who is buying and where their tickets go: an email, a number proved by SMS, or both (decision
 * 453). SMS is offered when the order has something to pay, with the number's country beside the
 * number; with SMS the email is optional.
 */
export function BuyerContactFields({
  checkout,
  token,
  control,
  setValue,
  provedNumber,
  onProved,
}: BuyerContactFieldsProps) {
  const t = useTranslations('checkout');
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const { sms } = checkout;
  const isBySms = useWatch({ control, name: 'phoneChannel' }) === 'SMS';

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormTextField
        autoComplete="given-name"
        control={control}
        label={t('form.firstName')}
        name="firstName"
      />
      <FormTextField
        autoComplete="family-name"
        control={control}
        label={t('form.lastName')}
        name="lastName"
      />
      <FormTextField
        autoComplete="email"
        control={control}
        isRequired={!isBySms}
        description={
          suggestion ? (
            <Button
              className="-ms-2 text-start whitespace-normal"
              size="sm"
              variant="ghost"
              onPress={() => {
                setValue('email', suggestion, { shouldValidate: true });
                setSuggestion(null);
              }}
            >
              {t('form.didYouMean', { suggestion })}
            </Button>
          ) : (
            t(isBySms ? 'sms.emailOptional' : 'form.emailHint')
          )
        }
        label={t('form.email')}
        name="email"
        type="email"
        onBlur={(email) => {
          setSuggestion(suggestEmail(email));
        }}
      />
      <div className="flex flex-col gap-4 sm:col-span-2 sm:flex-row sm:items-start">
        {sms && (
          <Controller
            control={control}
            name="phoneCountry"
            render={({ field }) => (
              <PhoneCountrySelect
                countries={sms.countries}
                label={t('form.phoneCountry')}
                value={field.value ?? sms.homeCountry ?? 'NP'}
                onChange={field.onChange}
              />
            )}
          />
        )}
        <div className="min-w-0 flex-1">
          <FormTextField
            autoComplete="tel-national"
            control={control}
            description={t(sms ? 'form.phoneHintSms' : 'form.phoneHint')}
            isRequired={false}
            label={t('form.phone')}
            name="phone"
            type="tel"
          />
        </div>
      </div>
      {sms && (
        <SmsTicketsField
          checkout={checkout}
          control={control}
          provedNumber={provedNumber}
          sms={sms}
          token={token}
          onProved={(proved) => {
            onProved(proved.isPhoneVerified ? proved.phone : null);
          }}
        />
      )}
    </div>
  );
}
