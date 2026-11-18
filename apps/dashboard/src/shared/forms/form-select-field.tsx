'use client';

import { Description, FieldError, Label, ListBox, Select } from '@heroui/react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

type FormSelectFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  description?: ReactNode;
  /** Shown with nothing chosen. HeroUI's own is English, so one is always passed. */
  placeholder?: string;
  options: readonly { value: string; label: string }[];
  isDisabled?: boolean;
  /** Called with the new choice, after the form has it. */
  onValueChange?: (value: string) => void;
};

/** Empty strings can't be keys in a collection, so "none" travels as this. */
export const NO_SELECTION = 'none';

export function FormSelectField<Values extends FieldValues>({
  control,
  name,
  label,
  description,
  placeholder,
  options,
  isDisabled,
  onValueChange,
}: FormSelectFieldProps<Values>) {
  const t = useTranslations('form');

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Select
          fullWidth
          isDisabled={isDisabled}
          isInvalid={fieldState.invalid}
          name={field.name}
          placeholder={placeholder ?? t('choose')}
          validationBehavior="aria"
          value={field.value}
          onChange={(value) => {
            field.onChange(value);
            onValueChange?.(String(value));
          }}
        >
          <Label>{label}</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          {description !== undefined && <Description>{description}</Description>}
          <FieldError>{fieldState.error?.message}</FieldError>
          <Select.Popover>
            <ListBox>
              {options.map((option) => (
                <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
                  {option.label}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
      )}
    />
  );
}
