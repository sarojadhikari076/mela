'use client';

import { Button } from '@heroui/react';
import {
  SMS_COUNTRY_CODES,
  suggestEmail,
  type CheckoutDetails,
  type CheckoutView,
} from '@mela/contracts';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useWatch, type Control, type UseFormSetValue } from 'react-hook-form';

import { phoneCountryFor } from './details-contact';
import { PhoneField } from './phone-field';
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
 * 453). SMS is offered when the order has something to pay and Mela can text the number's
 * country; with SMS the email is optional. The number's country is part of the phone field
 * whether or not SMS is offered (decision 860).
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
      {/* Full width, so an address is never cut short beside an empty half of the row. */}
      <div className="sm:col-span-2">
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
      </div>
      <div className="sm:col-span-2">
        <PhoneField
          control={control}
          countries={sms?.countries ?? SMS_COUNTRY_CODES}
          description={t(sms ? 'form.phoneHintSms' : 'form.phoneHint')}
          homeCountry={phoneCountryFor(checkout)}
        />
      </div>
      {sms && (
        <div className="sm:col-span-2">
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
        </div>
      )}
    </div>
  );
}
