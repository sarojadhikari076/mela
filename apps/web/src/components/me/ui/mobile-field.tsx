'use client';

import { Description, FieldError, InputGroup, Label, TextField } from '@heroui/react';
import { SMS_COUNTRY_CODES, type SmsCountry } from '@mela/contracts';

import { CountryCode } from '../../checkout/phone-field';

export type MobileFieldProps = {
  label: string;
  countryLabel: string;
  description?: string;
  /** Why the number was refused, shown in place of the description. */
  error?: string | null;
  country: SmsCountry;
  value: string;
  onCountry: (country: SmsCountry) => void;
  onChange: (value: string) => void;
};

/**
 * A mobile with its country as the field's first part, as checkout's is (decision 860), so a number
 * written the way people write it at home reads right. Every country Mela knows: a guest's mobile
 * finds their Mela account wherever they live, even where Mela doesn't text.
 */
export function MobileField({
  label,
  countryLabel,
  description,
  error = null,
  country,
  value,
  onCountry,
  onChange,
}: MobileFieldProps) {
  return (
    <TextField
      fullWidth
      isInvalid={error !== null}
      type="tel"
      validationBehavior="aria"
      value={value}
      onChange={onChange}
    >
      <Label>{label}</Label>
      <InputGroup fullWidth>
        <CountryCode
          countries={SMS_COUNTRY_CODES}
          label={countryLabel}
          value={country}
          onChange={onCountry}
        />
        <InputGroup.Input autoComplete="off" inputMode="tel" />
      </InputGroup>
      {error === null && description !== undefined && <Description>{description}</Description>}
      <FieldError>{error}</FieldError>
    </TextField>
  );
}
