'use client';

import { Button, Form, Input, Label, TextField } from '@heroui/react';
import type { Route } from 'next';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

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

  const field = (name: keyof typeof values, label: string, type: 'date' | 'text') => (
    <TextField
      className="w-full sm:w-44"
      value={values[name]}
      onChange={(value) => {
        setValues((current) => ({ ...current, [name]: value }));
      }}
    >
      <Label>{label}</Label>
      <Input inputMode={type === 'text' ? 'decimal' : undefined} type={type} />
    </TextField>
  );

  return (
    <Form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(submitEvent) => {
        submitEvent.preventDefault();
        show();
      }}
    >
      {field('from', t('from'), 'date')}
      {field('to', t('to'), 'date')}
      {field('rate', t('rate'), 'text')}
      <Button type="submit" variant="secondary">
        {t('show')}
      </Button>
    </Form>
  );
}
