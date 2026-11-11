'use client';

import { Autocomplete, FieldError, Label, ListBox, SearchField, useFilter } from '@heroui/react';
import { COUNTRY_CODES, DEFAULT_COUNTRY } from '@mela/contracts';
import { LANGUAGE_LOCALES } from '@mela/i18n';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

type Country = { id: string; name: string };

/**
 * The UK first, as most buyers are, and the rest in the order people look for them, each named
 * in the page's language, as `Intl` names it (decision 440).
 */
function countriesIn(locale: string): Country[] {
  const names = new Intl.DisplayNames([locale], { type: 'region' });

  return [
    { id: DEFAULT_COUNTRY, name: names.of(DEFAULT_COUNTRY) ?? DEFAULT_COUNTRY },
    ...COUNTRY_CODES.filter((code) => code !== DEFAULT_COUNTRY)
      .map((id) => ({ id, name: names.of(id) ?? id }))
      .toSorted((first, second) => first.name.localeCompare(second.name, locale)),
  ];
}

export type CountryFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPath<Values>;
};

/** Autocomplete rather than Select, because nobody should scroll past 249 countries. */
export function CountryField<Values extends FieldValues>({
  control,
  name,
}: CountryFieldProps<Values>) {
  const { contains } = useFilter({ sensitivity: 'base' });
  const t = useTranslations('checkout.form');
  const language = useLocale();
  const countries = useMemo(() => countriesIn(LANGUAGE_LOCALES[language]), [language]);

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Autocomplete
          fullWidth
          isRequired
          isInvalid={fieldState.invalid}
          validationBehavior="aria"
          value={field.value}
          onChange={(key) => {
            if (typeof key === 'string') {
              field.onChange(key);
            }
          }}
        >
          <Label>{t('country')}</Label>
          <Autocomplete.Trigger>
            <Autocomplete.Value />
            <Autocomplete.Indicator />
          </Autocomplete.Trigger>
          <FieldError>{fieldState.error?.message}</FieldError>
          <Autocomplete.Popover>
            <Autocomplete.Filter filter={contains}>
              <SearchField aria-label={t('searchCountries')} autoFocus>
                <SearchField.Group>
                  <SearchField.SearchIcon />
                  <SearchField.Input placeholder={t('searchCountries')} />
                </SearchField.Group>
              </SearchField>
              <ListBox aria-label={t('countries')} items={countries}>
                {(country: Country) => (
                  <ListBox.Item id={country.id} textValue={country.name}>
                    <Label>{country.name}</Label>
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                )}
              </ListBox>
            </Autocomplete.Filter>
          </Autocomplete.Popover>
        </Autocomplete>
      )}
    />
  );
}
