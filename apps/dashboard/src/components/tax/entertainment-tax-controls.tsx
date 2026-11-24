'use client';

import { Button, Input, Label, TextField } from '@heroui/react';
import { Form } from '@mela/ui';
import type { Route } from 'next';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { DatePickerField } from '../../shared/forms/date-time-field';

export type EntertainmentTaxControlsProps = { from: string; to: string; ratePercent: string };

/** The days and the rate, kept in the address so a report can be shared or bookmarked. */
export function EntertainmentTaxControls({ from, to, ratePercent }: EntertainmentTaxControlsProps) {
  const t = useTranslations('entertainmentTax');
  const router = useRouter();
  const pathname = usePathname();
  const [values, setValues] = useState({ from, to, rate: ratePercent });

  function show() {
    const params = new URLSearchParams();

    for (const [key, value] of Object.entries(values)) {
      if (value.trim() !== '') {
        params.set(key, value.trim());
      }
    }

    router.push(`${pathname}?${params.toString()}` as Route);
  }

  const day = (name: 'from' | 'to', label: string) => (
    <DatePickerField
      className="w-full sm:w-44"
      granularity="day"
      isRequired={false}
      label={label}
      value={values[name]}
      onChange={(value) => {
        setValues((current) => ({ ...current, [name]: value }));
      }}
    />
  );

  return (
    <Form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(submitEvent) => {
        submitEvent.preventDefault();
        show();
      }}
    >
      {day('from', t('from'))}
      {day('to', t('to'))}
      <TextField
        className="w-full sm:w-44"
        value={values.rate}
        onChange={(value) => {
          setValues((current) => ({ ...current, rate: value }));
        }}
      >
        <Label>{t('rate')}</Label>
        <Input inputMode="decimal" />
      </TextField>
      <Button type="submit" variant="secondary">
        {t('show')}
      </Button>
    </Form>
  );
}
