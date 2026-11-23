'use client';

import { Paragraph } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { bookingPaymentsControllerRecord, bookingPaymentsControllerVoid } from '@mela/api-client';
import {
  createRequestKeys,
  PAYER_MAX_LENGTH,
  PAYMENT_METHODS,
  PAYMENT_REFERENCE_MAX_LENGTH,
  VENUE_BILL_NUMBER_MAX_LENGTH,
  VOID_REASON_MAX_LENGTH,
  type CurrencyCode,
} from '@mela/contracts';
import { currencySymbol } from '@mela/i18n';
import { parseAmount } from '@mela/pricing';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { FormRadioGroup } from '../../shared/forms/form-radio-group';
import { FormSwitch } from '../../shared/forms/form-switch';
import { useVenueCall, VenueSheet } from '../../shared/forms/venue-sheet';

import { wordsFrom } from './booking-sheet';

type MoneyWords = ReturnType<typeof useTranslations<'money'>>;

export type BookingPath = { orgId: string; bookingId: string };

const recordFormSchema = (t: MoneyWords) =>
  z.object({
    amount: z.string().refine((value) => (parseAmount(value) ?? 0) > 0, t('record.amountRequired')),
    method: z.enum(PAYMENT_METHODS),
    payer: z.string().trim().min(1, t('record.payerRequired')).max(PAYER_MAX_LENGTH),
    reference: z.string().trim().max(PAYMENT_REFERENCE_MAX_LENGTH),
    venueBillNumber: z.string().trim().max(VENUE_BILL_NUMBER_MAX_LENGTH),
    seen: z.boolean(),
  });

type RecordValues = z.infer<ReturnType<typeof recordFormSchema>>;

export type RecordPaymentSheetProps = {
  path: BookingPath;
  currency: CurrencyCode;
  /** Who usually pays, from the schedule, or the family's name. */
  payer: string;
  onClose: () => void;
};

/**
 * Records money a family paid the venue (decision 724). "Seen" is off unless the cashier turns it
 * on: a QR screenshot is recorded, and gets its receipt only once the money is in the account.
 * The key follows the payment (decision 1057): the same amount, method and payer sent again keeps
 * its key and is recorded once, and an edited amount gets a new one, so it isn't answered with the
 * first payment. The reference, bill number and "seen" stay out of it, as they do for the API.
 */
export function RecordPaymentSheet({ path, currency, payer, onClose }: RecordPaymentSheetProps) {
  const t = useTranslations('money');
  const call = useVenueCall();
  const [keyFor] = useState(() => createRequestKeys(() => crypto.randomUUID()));
  const form = useForm<RecordValues>({
    resolver: zodResolver(recordFormSchema(t)),
    defaultValues: {
      amount: '',
      method: 'CASH',
      payer,
      reference: '',
      venueBillNumber: '',
      seen: false,
    },
    mode: 'onTouched',
  });

  function send(values: RecordValues) {
    return call(() =>
      bookingPaymentsControllerRecord({
        client: browserApi,
        path,
        body: {
          key: keyFor({
            amountMinor: parseAmount(values.amount) ?? 0,
            method: values.method,
            payer: values.payer,
          }),
          amountMinor: parseAmount(values.amount) ?? 0,
          method: values.method,
          payer: values.payer,
          reference: values.reference || null,
          venueBillNumber: values.venueBillNumber || null,
          seen: values.seen,
        },
      }),
    );
  }

  return (
    <VenueSheet
      isNew
      form={form}
      send={send}
      words={wordsFrom({
        addTitle: t('record.addTitle'),
        add: t('record.add'),
        added: t('record.added'),
      })}
      onClose={onClose}
    >
      <FormTextField
        control={form.control}
        inputMode="decimal"
        label={`${t('record.amount')} (${currencySymbol(currency)})`}
        name="amount"
      />
      <FormRadioGroup
        control={form.control}
        label={t('record.method')}
        name="method"
        options={PAYMENT_METHODS.map((value) => ({ value, label: t(`method.${value}`) }))}
        orientation="horizontal"
      />
      <FormTextField control={form.control} label={t('record.payer')} name="payer" />
      <FormTextField
        control={form.control}
        description={t('record.referenceDescription')}
        isRequired={false}
        label={t('record.reference')}
        name="reference"
      />
      <FormTextField
        control={form.control}
        description={t('record.billDescription')}
        isRequired={false}
        label={t('record.billNumber')}
        name="venueBillNumber"
      />
      <FormSwitch
        control={form.control}
        description={t('record.seenDescription')}
        label={t('record.seen')}
        name="seen"
      />
    </VenueSheet>
  );
}

const voidFormSchema = (t: MoneyWords) =>
  z.object({
    reason: z.string().trim().min(3, t('void.reasonRequired')).max(VOID_REASON_MAX_LENGTH),
  });

type VoidValues = z.infer<ReturnType<typeof voidFormSchema>>;

export type VoidPaymentSheetProps = { path: BookingPath; paymentId: string; onClose: () => void };

/** Voids a payment and its receipt with a reason; nothing is deleted (decision 724). */
export function VoidPaymentSheet({ path, paymentId, onClose }: VoidPaymentSheetProps) {
  const t = useTranslations('money');
  const call = useVenueCall();
  const form = useForm<VoidValues>({
    resolver: zodResolver(voidFormSchema(t)),
    defaultValues: { reason: '' },
    mode: 'onTouched',
  });

  return (
    <VenueSheet
      isNew
      form={form}
      send={({ reason }) =>
        call(() =>
          bookingPaymentsControllerVoid({
            client: browserApi,
            path: { ...path, paymentId },
            body: { reason },
          }),
        )
      }
      words={wordsFrom({
        addTitle: t('void.addTitle'),
        add: t('void.add'),
        added: t('void.added'),
      })}
      onClose={onClose}
    >
      <Paragraph className="text-muted" size="sm">
        {t('void.description')}
      </Paragraph>
      <FormTextField control={form.control} label={t('void.reason')} name="reason" />
    </VenueSheet>
  );
}
