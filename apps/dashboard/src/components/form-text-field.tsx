'use client';

import { Description, FieldError, Input, Label, TextField } from '@heroui/react';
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
}: FormTextFieldProps<Values>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          fullWidth
          isRequired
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
          <Input ref={field.ref} autoComplete={autoComplete} />
          {description && !fieldState.invalid && <Description>{description}</Description>}
          <FieldError>{fieldState.error?.message}</FieldError>
        </TextField>
      )}
    />
  );
}
