'use client';

import { Autocomplete, FieldError, Label, ListBox, SearchField, useFilter } from '@heroui/react';
import { canonicalTimeZone } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

import { zoneOptions, type ZoneOption } from '../../lib/time-zone-options';

type TimezoneFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPath<Values>;
  isDisabled?: boolean;
  /** The organisation's own zone, listed first. */
  homeTimeZone?: string;
};

export function TimezoneField<Values extends FieldValues>({
  control,
  name,
  isDisabled,
  homeTimeZone,
}: TimezoneFieldProps<Values>) {
  const t = useTranslations('form');
  const { contains } = useFilter({ sensitivity: 'base' });

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const zones = zoneOptions(field.value, homeTimeZone);

        return (
          <Autocomplete
            fullWidth
            isDisabled={isDisabled}
            isInvalid={fieldState.invalid}
            isRequired
            placeholder={t('chooseTimezone')}
            validationBehavior="aria"
            value={typeof field.value === 'string' ? canonicalTimeZone(field.value) : null}
            onChange={(key) => {
              if (typeof key === 'string') {
                field.onChange(key);
              }
            }}
          >
            <Label>{t('timezone')}</Label>
            <Autocomplete.Trigger>
              <Autocomplete.Value />
              <Autocomplete.Indicator />
            </Autocomplete.Trigger>
            <FieldError>{fieldState.error?.message}</FieldError>
            <Autocomplete.Popover>
              <Autocomplete.Filter filter={contains}>
                <SearchField aria-label={t('searchTimezones')} autoFocus>
                  <SearchField.Group>
                    <SearchField.SearchIcon />
                    <SearchField.Input placeholder={t('searchTimezones')} />
                  </SearchField.Group>
                </SearchField>
                <ListBox aria-label={t('timezones')} items={zones}>
                  {(zone: ZoneOption) => (
                    // The id is searchable too, so "Asia" or "Kolkata" finds its zones.
                    <ListBox.Item id={zone.id} textValue={`${zone.name} ${zone.id}`}>
                      <Label>{zone.name}</Label>
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  )}
                </ListBox>
              </Autocomplete.Filter>
            </Autocomplete.Popover>
          </Autocomplete>
        );
      }}
    />
  );
}
