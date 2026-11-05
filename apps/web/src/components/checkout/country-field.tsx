'use client';

import { Autocomplete, FieldError, Label, ListBox, SearchField, useFilter } from '@heroui/react';
import { COUNTRY_CODES, DEFAULT_COUNTRY } from '@ticketpulse/contracts';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

const names = new Intl.DisplayNames(['en-GB'], { type: 'region' });

/** The UK first, as most buyers are, and the rest in the order people look for them. */
const COUNTRIES = [
  { id: DEFAULT_COUNTRY as string, name: names.of(DEFAULT_COUNTRY) ?? DEFAULT_COUNTRY },
  ...COUNTRY_CODES.filter((code) => code !== DEFAULT_COUNTRY)
    .map((id) => ({ id: id, name: names.of(id) ?? id }))
    .toSorted((first, second) => first.name.localeCompare(second.name, 'en-GB')),
];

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
          <Label>Country</Label>
          <Autocomplete.Trigger>
            <Autocomplete.Value />
            <Autocomplete.Indicator />
          </Autocomplete.Trigger>
          <FieldError>{fieldState.error?.message}</FieldError>
          <Autocomplete.Popover>
            <Autocomplete.Filter filter={contains}>
              <SearchField aria-label="Search countries" autoFocus>
                <SearchField.Group>
                  <SearchField.SearchIcon />
                  <SearchField.Input placeholder="Search countries" />
                </SearchField.Group>
              </SearchField>
              <ListBox aria-label="Countries" items={COUNTRIES}>
                {(country: (typeof COUNTRIES)[number]) => (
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
