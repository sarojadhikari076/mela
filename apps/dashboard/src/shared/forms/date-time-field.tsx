'use client';

import {
  Calendar,
  CloseButton,
  DateField,
  DatePicker,
  Description,
  FieldError,
  I18nProvider,
  Label,
} from '@heroui/react';
import { parseDateTime } from '@internationalized/date';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

type DateTimeFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  isDisabled?: boolean;
  isRequired?: boolean;
  description?: string;
};

/**
 * A date and time with no timezone, as the organiser reads it on a poster. The form holds it as
 * `YYYY-MM-DDTHH:mm:ss`, and `lib/event-times.ts` converts it using the event's timezone.
 */
export function DateTimeField<Values extends FieldValues>({
  control,
  name,
  label,
  isDisabled,
  isRequired = true,
  description,
}: DateTimeFieldProps<Values>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const canClear = !isRequired && !isDisabled && Boolean(field.value);

        return (
          // The server has no browser locale, so this keeps both renders the same.
          <I18nProvider locale="en-GB">
            <DatePicker
              className="w-full"
              granularity="minute"
              hourCycle={24}
              isDisabled={isDisabled}
              isInvalid={fieldState.invalid}
              isRequired={isRequired}
              name={field.name}
              validationBehavior="aria"
              value={field.value ? parseDateTime(field.value) : null}
              onChange={(value) => {
                field.onChange(value?.toString() ?? '');
              }}
            >
              <Label>{label}</Label>
              <DateField.Group fullWidth>
                <DateField.Input>
                  {(segment) => <DateField.Segment segment={segment} />}
                </DateField.Input>
                <DateField.Suffix className="gap-1">
                  {canClear && (
                    // No slot, or the picker would treat this as a second calendar button.
                    <CloseButton
                      aria-label={`Clear ${label}`}
                      className="pointer-events-auto size-5 p-0.5"
                      slot={null}
                      variant="default"
                      onPress={() => {
                        field.onChange('');
                      }}
                    />
                  )}
                  <DatePicker.Trigger>
                    <DatePicker.TriggerIndicator />
                  </DatePicker.Trigger>
                </DateField.Suffix>
              </DateField.Group>
              {description && !fieldState.invalid && <Description>{description}</Description>}
              <FieldError>{fieldState.error?.message}</FieldError>
              <DatePicker.Popover>
                <Calendar aria-label={label}>
                  <Calendar.Header>
                    <Calendar.YearPickerTrigger>
                      <Calendar.YearPickerTriggerHeading />
                      <Calendar.YearPickerTriggerIndicator />
                    </Calendar.YearPickerTrigger>
                    <Calendar.NavButton slot="previous" />
                    <Calendar.NavButton slot="next" />
                  </Calendar.Header>
                  <Calendar.Grid>
                    <Calendar.GridHeader>
                      {(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
                    </Calendar.GridHeader>
                    <Calendar.GridBody>{(date) => <Calendar.Cell date={date} />}</Calendar.GridBody>
                  </Calendar.Grid>
                </Calendar>
              </DatePicker.Popover>
            </DatePicker>
          </I18nProvider>
        );
      }}
    />
  );
}
