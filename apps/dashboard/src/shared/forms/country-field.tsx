'use client';

import {
  countryOf,
  ORGANIZATION_COUNTRIES,
  timeZoneLabel,
  type CurrencyCode,
} from '@mela/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo } from 'react';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';

import { FormSelectField } from './form-select-field';

type CountryFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPath<Values>;
  /** The country chosen now, for the line saying what it sets. */
  value: string;
  /** What the currency it sets is called, as the currencies list names it. */
  currencyName: (currency: CurrencyCode) => string;
  /** A line under that, such as online rupee payments still to come. */
  note?: string;
  /** In place of what the country sets, where choosing it sets nothing else (Settings). */
  hint?: string;
};

/**
 * The countries Mela sets up in, named in the reader's language from the messages (a runtime's
 * own ICU names them differently, which won't hydrate), with Nepal first
 * (decision 426) and the rest by name. The line under it says what the choice sets (decision 763).
 */
export function CountryField<Values extends FieldValues>({
  control,
  name,
  value,
  currencyName,
  note,
  hint,
}: CountryFieldProps<Values>) {
  const t = useTranslations('organisation');
  const countryNames = useTranslations('countryNames');
  const locale = useLocale();
  const options = useMemo(() => {
    const [first, ...rest] = ORGANIZATION_COUNTRIES.map(({ code }) => ({
      value: code,
      label: countryNames(code),
    }));

    return [first, ...rest.toSorted((a, b) => a.label.localeCompare(b.label, locale))].filter(
      (option) => option !== undefined,
    );
  }, [countryNames, locale]);
  const country = countryOf(value);
  const sets =
    hint ??
    (country &&
      t('countryHint', {
        currency: currencyName(country.currency),
        zone: timeZoneLabel(country.timeZone),
      }));

  return (
    <FormSelectField
      control={control}
      description={
        <>
          {sets}
          {note && <span className="block">{note}</span>}
        </>
      }
      label={t('country')}
      name={name}
      options={options}
    />
  );
}
