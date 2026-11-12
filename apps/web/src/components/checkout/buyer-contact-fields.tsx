'use client';

import { Button } from '@heroui/react';
import { suggestEmail, type CheckoutDetails, type CheckoutView } from '@mela/contracts';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useWatch, type Control, type UseFormSetValue } from 'react-hook-form';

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
 * Who is buying and where their tickets go: an email, a number proved by SMS, or both, as the
 * organiser allows (decision 447). With SMS the email is optional, and without email it isn't
 * asked for at all.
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
  const offersEmail = checkout.ticketChannels.includes('EMAIL');
  const offersSms = checkout.ticketChannels.includes('SMS');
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
      {offersEmail && (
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
      )}
      <FormTextField
        autoComplete="tel"
        control={control}
        description={t('form.phoneHint')}
        label={t('form.phone')}
        name="phone"
        type="tel"
      />
      {offersSms && (
        <SmsTicketsField
          checkout={checkout}
          control={control}
          isRequired={!offersEmail}
          provedNumber={provedNumber}
          token={token}
          onProved={(proved) => {
            onProved(proved.isPhoneVerified ? proved.phone : null);
          }}
        />
      )}
    </div>
  );
}
