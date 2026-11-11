'use client';

import { Checkbox, FieldError, Input, Label, Paragraph, TextField } from '@heroui/react';
import type { CheckoutDetails } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import type { ComponentProps } from 'react';
import { Controller, type Control } from 'react-hook-form';

export type AttendeeFieldProps = {
  control: Control<CheckoutDetails>;
  name: `attendees.${number}.name` | `attendees.${number}.email`;
  label: string;
  type?: ComponentProps<typeof TextField>['type'];
};

function AttendeeField({ control, name, label, type = 'text' }: AttendeeFieldProps) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          fullWidth
          isInvalid={fieldState.invalid}
          name={field.name}
          type={type}
          validationBehavior="aria"
          value={field.value}
          onBlur={field.onBlur}
          onChange={field.onChange}
        >
          <Label>{label}</Label>
          <Input ref={field.ref} autoComplete="off" />
          <FieldError>{fieldState.error?.message}</FieldError>
        </TextField>
      )}
    />
  );
}

export type AttendeeFieldsProps = {
  control: Control<CheckoutDetails>;
  index: number;
  label: string;
};

export function AttendeeFields({ control, index, label }: AttendeeFieldsProps) {
  const t = useTranslations('checkout.form');

  return (
    <div className="flex flex-col gap-3" role="group" aria-label={label}>
      <Paragraph size="sm" className="font-medium">
        {label}
      </Paragraph>
      <div className="grid gap-4 sm:grid-cols-2">
        <AttendeeField control={control} label={t('theirName')} name={`attendees.${index}.name`} />
        <AttendeeField
          control={control}
          label={t('theirEmail')}
          name={`attendees.${index}.email`}
          type="email"
        />
      </div>
      <Controller
        control={control}
        name={`attendees.${index}.sendTicket`}
        render={({ field }) => (
          <Checkbox isSelected={field.value} onChange={field.onChange}>
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>{t('emailToThem')}</Label>
            </Checkbox.Content>
          </Checkbox>
        )}
      />
    </div>
  );
}
