'use client';

import { ChevronDown } from '@gravity-ui/icons';
import { Description, FieldError, InputGroup, Label, TextField } from '@heroui/react';
import {
  SMS_COUNTRY_CODES,
  SMS_DIAL_CODES,
  type CheckoutDetails,
  type SmsCountry,
} from '@mela/contracts';
import { LANGUAGE_LOCALES } from '@mela/i18n';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { Controller, type Control } from 'react-hook-form';

function isSmsCountry(value: string): value is SmsCountry {
  return (SMS_COUNTRY_CODES as readonly string[]).includes(value);
}

export type CountryCodeProps = {
  countries: readonly SmsCountry[];
  value: SmsCountry;
  onChange: (country: SmsCountry) => void;
  label: string;
};

/**
 * The number's country, inside the phone field as its first part (decision 860). The browser's own
 * select sits over the dial code it shows, invisible, so a phone opens its native picker and the
 * page carries no list box for it: checkout's own JavaScript has a 25 KB budget (doc 11).
 */
export function CountryCode({ countries, value, onChange, label }: CountryCodeProps) {
  const language = useLocale();
  const names = useMemo(
    () => new Intl.DisplayNames([LANGUAGE_LOCALES[language]], { type: 'region' }),
    [language],
  );

  return (
    <InputGroup.Prefix className="relative -ms-1 me-1 flex items-center gap-0.5 rounded-sm pe-2 text-foreground tabular-nums has-[select:focus-visible]:ring-2 has-[select:focus-visible]:ring-focus">
      <span>+{SMS_DIAL_CODES[value]}</span>
      <ChevronDown aria-hidden className="size-3.5 text-muted" />
      <select
        aria-label={label}
        className="absolute inset-0 cursor-pointer opacity-0"
        value={value}
        // The group focuses its input on any click inside it, which would shut this picker.
        onChange={(event) => {
          if (isSmsCountry(event.target.value)) {
            onChange(event.target.value);
          }
        }}
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        {countries.map((country) => (
          <option key={country} value={country}>
            {names.of(country) ?? country} (+{SMS_DIAL_CODES[country]})
          </option>
        ))}
      </select>
    </InputGroup.Prefix>
  );
}

export type PhoneFieldProps = {
  control: Control<CheckoutDetails>;
  /** The countries to offer: the ones Mela can text when SMS is live, else every one it knows. */
  countries: readonly SmsCountry[];
  /** Where the country starts when the buyer has chosen none: the event currency's own. */
  homeCountry: SmsCountry;
  description: string;
};

/**
 * One field for the buyer's number, with its country as the first part of it (spec 4.1), so a
 * number written the way people write it at home (`07400 123456`, `98XXXXXXXX`) is stored with its
 * country even when no text is ever sent (`contactOf` in the API).
 */
export function PhoneField({ control, countries, homeCountry, description }: PhoneFieldProps) {
  const t = useTranslations('checkout.form');

  return (
    <Controller
      control={control}
      name="phone"
      render={({ field, fieldState }) => (
        <TextField
          fullWidth
          isInvalid={fieldState.invalid}
          isRequired={false}
          name={field.name}
          type="tel"
          validationBehavior="aria"
          value={field.value}
          onBlur={field.onBlur}
          onChange={field.onChange}
        >
          <Label>{t('phone')}</Label>
          <InputGroup fullWidth>
            <Controller
              control={control}
              name="phoneCountry"
              render={({ field: country }) => (
                <CountryCode
                  countries={countries}
                  label={t('phoneCountry')}
                  value={country.value ?? homeCountry}
                  onChange={country.onChange}
                />
              )}
            />
            <InputGroup.Input ref={field.ref} autoComplete="tel-national" />
          </InputGroup>
          {!fieldState.invalid && <Description>{description}</Description>}
          <FieldError>{fieldState.error?.message}</FieldError>
        </TextField>
      )}
    />
  );
}
