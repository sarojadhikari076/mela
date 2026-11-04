'use client';

import { Description, FieldError, Input, Label, TextArea, TextField } from '@heroui/react';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';
import { Controller } from 'react-hook-form';

/** One labelled field, with its hint until there's a problem, then the problem instead. */
export function IssueField<Values extends FieldValues>({
  control,
  name,
  label,
  description,
  isRequired,
  multiline,
  type,
  autoComplete,
}: {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  description?: string;
  isRequired?: boolean;
  multiline?: boolean;
  type?: 'text' | 'email' | 'tel';
  autoComplete?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          fullWidth
          isInvalid={fieldState.invalid}
          isRequired={isRequired ?? false}
          name={field.name}
          type={type ?? 'text'}
          validationBehavior="aria"
          value={field.value}
          onBlur={field.onBlur}
          onChange={field.onChange}
        >
          <Label>{label}</Label>
          {multiline ? (
            <TextArea ref={field.ref} rows={4} />
          ) : (
            <Input ref={field.ref} autoComplete={autoComplete ?? 'off'} />
          )}
          {description && !fieldState.invalid && <Description>{description}</Description>}
          <FieldError>{fieldState.error?.message}</FieldError>
        </TextField>
      )}
    />
  );
}
