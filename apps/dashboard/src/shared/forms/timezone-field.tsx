'use client';

import { Autocomplete, FieldError, Label, ListBox, SearchField, useFilter } from '@heroui/react';
import { useTranslations } from 'next-intl';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

const TIME_ZONES = Intl.supportedValuesOf('timeZone').map((id) => ({
  id,
  name: id.replaceAll('_', ' '),
}));

type TimezoneFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPath<Values>;
  isDisabled?: boolean;
};

export function TimezoneField<Values extends FieldValues>({
  control,
  name,
  isDisabled,
}: TimezoneFieldProps<Values>) {
  const t = useTranslations('form');
  const { contains } = useFilter({ sensitivity: 'base' });

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Autocomplete
          fullWidth
          isDisabled={isDisabled}
          isInvalid={fieldState.invalid}
          isRequired
          validationBehavior="aria"
          value={field.value}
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
              <ListBox aria-label={t('timezones')} items={TIME_ZONES}>
                {(zone: (typeof TIME_ZONES)[number]) => (
                  <ListBox.Item id={zone.id} textValue={zone.name}>
                    <Label>{zone.name}</Label>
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
