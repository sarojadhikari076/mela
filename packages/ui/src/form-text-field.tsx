'use client';

import {
  Description,
  FieldError,
  Input,
  InputGroup,
  Label,
  TextArea,
  TextField,
} from '@heroui/react';
import type { ComponentProps, ReactNode } from 'react';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

export type FormTextFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  /** Shown under the field until there's a problem, then the problem takes its place. */
  description?: ReactNode;
  type?: ComponentProps<typeof TextField>['type'];
  autoComplete?: string;
  /** Which keyboard a phone shows, such as `numeric` for a texted code. */
  inputMode?: ComponentProps<typeof Input>['inputMode'];
  /** Most fields are required, so a field says when it isn't. */
  isRequired?: boolean;
  isDisabled?: boolean;
  /** A text area rather than one line. */
  multiline?: boolean;
  rows?: number;
  /** Fixed text inside the field before what is typed, such as `mela.com/o/`. */
  prefix?: ReactNode;
  /** A nudge shown while the field is empty, never in place of a label or hint. */
  placeholder?: string;
  onValueChange?: (value: string) => void;
  /** Called with what was typed, such as to suggest a fix for an email address. */
  onBlur?: (value: string) => void;
};

/**
 * A HeroUI text field wired to React Hook Form, showing the shared schema's message on error. Every
 * form in the dashboard and the storefront uses this one.
 */
export function FormTextField<Values extends FieldValues>({
  control,
  name,
  label,
  description,
  type = 'text',
  autoComplete,
  inputMode,
  isRequired = true,
  isDisabled,
  multiline = false,
  rows = 5,
  prefix,
  placeholder,
  onValueChange,
  onBlur,
}: FormTextFieldProps<Values>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          fullWidth
          isDisabled={isDisabled}
          isInvalid={fieldState.invalid}
          isRequired={isRequired}
          name={field.name}
          type={type}
          validationBehavior="aria"
          value={field.value}
          onBlur={() => {
            field.onBlur();
            onBlur?.(String(field.value));
          }}
          onChange={(value) => {
            field.onChange(value);
            onValueChange?.(value);
          }}
        >
          <Label>{label}</Label>
          {multiline ? (
            <TextArea ref={field.ref} placeholder={placeholder} rows={rows} />
          ) : prefix === undefined ? (
            <Input
              ref={field.ref}
              autoComplete={autoComplete}
              inputMode={inputMode}
              placeholder={placeholder}
            />
          ) : (
            <InputGroup fullWidth>
              <InputGroup.Prefix className="text-muted">{prefix}</InputGroup.Prefix>
              <InputGroup.Input ref={field.ref} autoComplete={autoComplete} inputMode={inputMode} />
            </InputGroup>
          )}
          {description && !fieldState.invalid && <Description>{description}</Description>}
          <FieldError>{fieldState.error?.message}</FieldError>
        </TextField>
      )}
    />
  );
}
