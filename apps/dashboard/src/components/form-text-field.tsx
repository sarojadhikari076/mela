'use client';

import { Description, FieldError, Input, Label, TextArea, TextField } from '@heroui/react';
import type { ComponentProps } from 'react';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

type FormTextFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  description?: string;
  type?: ComponentProps<typeof TextField>['type'];
  autoComplete?: string;
  onValueChange?: (value: string) => void;
  multiline?: boolean;
  isRequired?: boolean;
  isDisabled?: boolean;
  /** `secondary` on a card or dialog, where the default would disappear into the surface. */
  variant?: 'primary' | 'secondary';
};

/** A HeroUI text field wired to React Hook Form, showing the schema's message on error. */
export function FormTextField<Values extends FieldValues>({
  control,
  name,
  label,
  description,
  type = 'text',
  autoComplete,
  onValueChange,
  multiline = false,
  isRequired = true,
  isDisabled,
  variant,
}: FormTextFieldProps<Values>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          fullWidth
          isRequired={isRequired}
          isDisabled={isDisabled}
          validationBehavior="aria"
          type={type}
          name={field.name}
          value={field.value}
          onChange={(value) => {
            field.onChange(value);
            onValueChange?.(value);
          }}
          onBlur={field.onBlur}
          isInvalid={fieldState.invalid}
        >
          <Label>{label}</Label>
          {multiline ? (
            <TextArea ref={field.ref} rows={5} variant={variant} />
          ) : (
            <Input ref={field.ref} autoComplete={autoComplete} variant={variant} />
          )}
          {description && !fieldState.invalid && <Description>{description}</Description>}
          <FieldError>{fieldState.error?.message}</FieldError>
        </TextField>
      )}
    />
  );
}
