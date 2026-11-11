'use client';

import {
  Autocomplete,
  Description,
  FieldError,
  Label,
  ListBox,
  Paragraph,
  SearchField,
  useFilter,
} from '@heroui/react';
import { useTranslations } from 'next-intl';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

export type MultiSelectOption = { value: string; label: string; detail?: string };

export type FormMultiSelectFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  placeholder: string;
  description?: string;
  options: readonly MultiSelectOption[];
};

/** Picks several things from a list that can be long, in the space of one field. */
export function FormMultiSelectField<Values extends FieldValues>({
  control,
  name,
  label,
  placeholder,
  description,
  options,
}: FormMultiSelectFieldProps<Values>) {
  const t = useTranslations('form');
  const { contains } = useFilter({ sensitivity: 'base' });

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Autocomplete
          fullWidth
          isInvalid={fieldState.invalid}
          name={field.name}
          placeholder={placeholder}
          selectionMode="multiple"
          validationBehavior="aria"
          value={field.value}
          onChange={field.onChange}
        >
          <Label>{label}</Label>
          <Autocomplete.Trigger>
            <Autocomplete.Value>
              {({ isPlaceholder, defaultChildren, selectedText }) =>
                isPlaceholder ? defaultChildren : selectedText
              }
            </Autocomplete.Value>
            <Autocomplete.Indicator />
          </Autocomplete.Trigger>
          {description && <Description>{description}</Description>}
          <FieldError>{fieldState.error?.message}</FieldError>
          <Autocomplete.Popover>
            <Autocomplete.Filter filter={contains}>
              <SearchField autoFocus aria-label={t('searchIn', { label })}>
                <SearchField.Group>
                  <SearchField.SearchIcon />
                  <SearchField.Input placeholder={t('search')} />
                </SearchField.Group>
              </SearchField>
              <ListBox
                aria-label={label}
                items={options.map((option) => ({ ...option, id: option.value }))}
                renderEmptyState={() => (
                  <Paragraph size="sm" className="p-4 text-center text-muted">
                    {t('nothingMatches')}
                  </Paragraph>
                )}
                selectionMode="multiple"
              >
                {({ id, label: optionLabel, detail }: MultiSelectOption & { id: string }) => (
                  <ListBox.Item id={id} textValue={optionLabel}>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <Label>{optionLabel}</Label>
                      {detail && <span className="text-xs text-muted">{detail}</span>}
                    </span>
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
