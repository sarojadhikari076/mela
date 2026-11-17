'use client';

import { Description, FieldError, I18nProvider, Label, TimeField } from '@heroui/react';
import { parseTime } from '@internationalized/date';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

/** The form's `HH:mm`, or nothing yet. */
const timeOrNull = (value: unknown) =>
  typeof value === 'string' && value !== '' ? parseTime(value) : null;

export type TimeOfDayFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  description?: string;
};

/**
 * A time of day with no date and no timezone, such as a shift's start, held by the form as
 * `HH:mm`. Twelve-hour, as a palace says its shifts ("6 in the evening"), and in en-GB on both
 * renders, so the server and the browser draw the same segments.
 */
export function TimeOfDayField<Values extends FieldValues>({
  control,
  name,
  label,
  description,
}: TimeOfDayFieldProps<Values>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <I18nProvider locale="en-GB">
          <TimeField
            className="w-full"
            hourCycle={12}
            isInvalid={fieldState.invalid}
            isRequired
            name={field.name}
            validationBehavior="aria"
            value={timeOrNull(field.value)}
            onChange={(value) => {
              field.onChange(value ? value.toString().slice(0, 5) : '');
            }}
          >
            <Label>{label}</Label>
            <TimeField.Group fullWidth>
              <TimeField.Input>
                {(segment) => <TimeField.Segment segment={segment} />}
              </TimeField.Input>
            </TimeField.Group>
            {description && !fieldState.invalid && <Description>{description}</Description>}
            <FieldError>{fieldState.error?.message}</FieldError>
          </TimeField>
        </I18nProvider>
      )}
    />
  );
}
