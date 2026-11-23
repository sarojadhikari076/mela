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
import { parseDate, parseDateTime } from '@internationalized/date';
import { useTranslations } from 'next-intl';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

type DateTimeFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  isDisabled?: boolean;
  isRequired?: boolean;
  description?: string;
  /** A day alone, held as `YYYY-MM-DD`, such as a booking's date; a time of day too by default. */
  granularity?: 'day' | 'minute';
};

/**
 * A date and time with no timezone, as the organiser reads it on a poster. The form holds it as
 * `YYYY-MM-DDTHH:mm:ss`, and `lib/event-times.ts` converts it using the event's timezone.
 */
export function DateTimeField<Values extends FieldValues>({
  control,
  name,
  ...picker
}: DateTimeFieldProps<Values>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <DatePickerField
          {...picker}
          error={fieldState.error?.message}
          isInvalid={fieldState.invalid}
          name={field.name}
          value={typeof field.value === 'string' ? field.value : ''}
          onChange={field.onChange}
        />
      )}
    />
  );
}

export type DatePickerFieldProps = {
  label: string;
  /** `YYYY-MM-DD`, or with a time `YYYY-MM-DDTHH:mm:ss`; empty for none. */
  value: string;
  onChange: (value: string) => void;
  name?: string;
  isDisabled?: boolean;
  isRequired?: boolean;
  isInvalid?: boolean;
  description?: string;
  error?: string;
  granularity?: 'day' | 'minute';
  className?: string;
};

/**
 * HeroUI's date picker as every dashboard form draws it, typed or chosen from a calendar, with a
 * clear button when it may be empty. Its own component so a control outside a form, such as the
 * entertainment-tax report's days, is the same field rather than the browser's (decision 1064).
 */
export function DatePickerField({
  label,
  value,
  onChange,
  name,
  isDisabled,
  isRequired = true,
  isInvalid,
  description,
  error,
  granularity = 'minute',
  className = 'w-full',
}: DatePickerFieldProps) {
  const parse = granularity === 'day' ? parseDate : parseDateTime;
  const t = useTranslations('form');
  const canClear = !isRequired && !isDisabled && value !== '';

  return (
    // The server has no browser locale, so this keeps both renders the same.
    <I18nProvider locale="en-GB">
      <DatePicker
        className={className}
        granularity={granularity}
        hourCycle={24}
        isDisabled={isDisabled}
        isInvalid={isInvalid}
        isRequired={isRequired}
        name={name}
        validationBehavior="aria"
        value={value === '' ? null : parse(value)}
        onChange={(chosen) => {
          onChange(chosen?.toString() ?? '');
        }}
      >
        <Label>{label}</Label>
        {/*
          The group clips what does not fit, and the calendar button is at the end of it, so
          it is what disappears. The segments give way first instead: they can scroll inside
          their own box, and the suffix keeps its 24px whatever happens.
        */}
        <DateField.Group fullWidth>
          <DateField.Input className="min-w-0 overflow-x-auto">
            {(segment) => <DateField.Segment segment={segment} />}
          </DateField.Input>
          <DateField.Suffix className="shrink-0 gap-1">
            {canClear && (
              // No slot, or the picker would treat this as a second calendar button.
              <CloseButton
                aria-label={t('clear', { label })}
                className="pointer-events-auto size-5 p-0.5"
                slot={null}
                variant="default"
                onPress={() => {
                  onChange('');
                }}
              />
            )}
            <DatePicker.Trigger>
              <DatePicker.TriggerIndicator />
            </DatePicker.Trigger>
          </DateField.Suffix>
        </DateField.Group>
        {description !== undefined && description !== '' && !isInvalid && (
          <Description>{description}</Description>
        )}
        <FieldError>{error}</FieldError>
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
}
