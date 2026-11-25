'use client';

import { Button, FieldError, Input, Label, ListBox, Select, TextField } from '@heroui/react';
import {
  VENDOR_PAYMENT_METHODS,
  type NewVendorPayment,
  type VendorPaymentMethod,
} from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { Form, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { DayPicker } from './day-field';
import { rupeesToMinor } from './rupees';

const isMethod = (value: unknown): value is VendorPaymentMethod =>
  (VENDOR_PAYMENT_METHODS as readonly unknown[]).includes(value);

export type PaymentFormProps = { onSubmit: (payment: NewVendorPayment) => Promise<string | null> };

/** A payment as the family records it: how much, on which day, how. Mela moves none of it. */
export function PaymentForm({ onSubmit }: PaymentFormProps) {
  const t = useTranslations('functions.money');
  const [amount, setAmount] = useState('');
  const [paidOn, setPaidOn] = useState<string | null>(dateInNepal(new Date()));
  const [method, setMethod] = useState<VendorPaymentMethod>('CASH');
  const [isChecked, setChecked] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [isPending, setPending] = useState(false);
  const amountMinor = rupeesToMinor(amount);
  const isAmountWrong = amountMinor === null || Number.isNaN(amountMinor) || amountMinor <= 0;

  async function submit() {
    setChecked(true);
    setProblem(null);

    if (isAmountWrong || paidOn === null) {
      return;
    }

    setPending(true);

    const failed = await onSubmit({ amountMinor, paidOn, method });

    setPending(false);
    setProblem(failed);

    if (failed === null) {
      setAmount('');
      setChecked(false);
    }
  }

  return (
    <Form
      className="flex flex-col gap-3 rounded-xl bg-default p-4"
      validationBehavior="aria"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <TextField
          isInvalid={isChecked && isAmountWrong}
          isRequired
          value={amount}
          onChange={setAmount}
        >
          <Label>{t('amount')}</Label>
          <Input inputMode="numeric" />
          <FieldError />
        </TextField>
        <DayPicker isFromToday={false} label={t('paidOn')} value={paidOn} onChange={setPaidOn} />
        <Select
          fullWidth
          value={method}
          onChange={(key) => {
            if (isMethod(key)) {
              setMethod(key);
            }
          }}
        >
          <Label>{t('method')}</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {VENDOR_PAYMENT_METHODS.map((value) => (
                <ListBox.Item key={value} id={value} textValue={t(`methods.${value}`)}>
                  {t(`methods.${value}`)}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
      </div>
      {problem && <Problem message={problem} />}
      <Button
        className="self-end"
        isPending={isPending}
        size="sm"
        type="submit"
        variant="secondary"
      >
        {t('record')}
      </Button>
    </Form>
  );
}
