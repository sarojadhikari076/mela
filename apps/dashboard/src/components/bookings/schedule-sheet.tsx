'use client';

import { Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Paragraph } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { bookingPaymentsControllerSchedule } from '@mela/api-client';
import {
  MAX_PAYERS,
  PAYER_MAX_LENGTH,
  type BookingTerms,
  type CurrencyCode,
} from '@mela/contracts';
import { currencySymbol } from '@mela/i18n';
import { formatAmount, parseAmount } from '@mela/pricing';
import { FormTextField, IconButton } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useFieldArray, useForm, type UseFormReturn } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useVenueCall, VenueSheet } from '../../shared/forms/venue-sheet';

import { wordsFrom } from './booking-sheet';
import type { BookingPath } from './payment-sheets';

type MoneyWords = ReturnType<typeof useTranslations<'money'>>;

/** A share typed as a percentage, such as "60" or "33.33", in basis points. */
const toBp = (percent: string) => Math.round(Number(percent) * 100);

const scheduleFormSchema = (t: MoneyWords) =>
  z.object({
    total: z.string().refine((value) => (parseAmount(value) ?? 0) > 0, t('schedule.totalRequired')),
    payers: z
      .array(
        z.object({
          name: z.string().trim().min(1, t('record.payerRequired')).max(PAYER_MAX_LENGTH),
          share: z
            .string()
            .regex(/^\d{1,3}(\.\d{1,2})?$/, t('schedule.sharesMustAdd'))
            .refine((share) => toBp(share) > 0, t('schedule.sharesMustAdd')),
        }),
      )
      .min(1)
      .max(MAX_PAYERS)
      .refine(
        (payers) => payers.reduce((total, { share }) => total + toBp(share), 0) === 10_000,
        t('schedule.sharesMustAdd'),
      ),
  });

type ScheduleValues = z.infer<ReturnType<typeof scheduleFormSchema>>;

export type ScheduleSheetProps = {
  path: BookingPath;
  currency: CurrencyCode;
  terms: Pick<BookingTerms, 'advanceBp' | 'balanceDueDays'>;
  /** The total agreed before, or none. */
  totalMinor: number | null;
  /** The accepted quote's total, which the schedule then keeps (P1e), or null before one. */
  quotedTotalMinor: number | null;
  /** The payers already agreed and their shares, or none yet. */
  payers: { name: string; shareBp: number }[];
  familyName: string;
  onClose: () => void;
};

/**
 * The payment schedule a family agrees (decision 722): the all-in total, and who among them pays
 * what share. The advance and the balance's day come from the venue's terms, which it says.
 */
export function ScheduleSheet({
  path,
  currency,
  terms,
  totalMinor,
  quotedTotalMinor,
  payers,
  familyName,
  onClose,
}: ScheduleSheetProps) {
  const t = useTranslations('money');
  const call = useVenueCall();
  const form = useForm<ScheduleValues>({
    resolver: zodResolver(scheduleFormSchema(t)),
    defaultValues: {
      total: formatAmount(quotedTotalMinor ?? totalMinor ?? 0),
      payers:
        payers.length > 0
          ? payers.map(({ name, shareBp }) => ({ name, share: String(shareBp / 100) }))
          : [{ name: familyName, share: '100' }],
    },
    mode: 'onTouched',
  });

  function send({ total, payers: rows }: ScheduleValues) {
    return call(() =>
      bookingPaymentsControllerSchedule({
        client: browserApi,
        path,
        body: {
          totalMinor: parseAmount(total) ?? 0,
          between: [],
          payers: rows.map(({ name, share }) => ({ name, shareBp: toBp(share) })),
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
        addTitle: t('schedule.addTitle'),
        add: t('schedule.add'),
        added: t('schedule.added'),
      })}
      onClose={onClose}
    >
      <FormTextField
        control={form.control}
        description={quotedTotalMinor === null ? undefined : t('schedule.quoted')}
        inputMode="decimal"
        isDisabled={quotedTotalMinor !== null}
        label={`${t('schedule.total')} (${currencySymbol(currency)})`}
        name="total"
      />
      <Paragraph className="text-muted" size="sm">
        {t('schedule.terms', { advance: terms.advanceBp / 100, days: terms.balanceDueDays })}
      </Paragraph>
      <PayerRows form={form} />
    </VenueSheet>
  );
}

type PayerRowsProps = { form: UseFormReturn<ScheduleValues> };

/** The family's payers and their shares, one row each, adding up to the whole. */
function PayerRows({ form }: PayerRowsProps) {
  const t = useTranslations('money.schedule');
  const payers = useFieldArray({ control: form.control, name: 'payers' });
  const problem =
    form.formState.errors.payers?.root?.message ?? form.formState.errors.payers?.message;

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm font-medium">{t('payers')}</legend>
      {payers.fields.map((field, index) => (
        <div key={field.id} className="flex items-end gap-2">
          <div className="grow">
            <FormTextField
              control={form.control}
              label={t('payerName')}
              name={`payers.${index}.name`}
            />
          </div>
          <div className="w-24">
            <FormTextField
              control={form.control}
              inputMode="decimal"
              label={t('share')}
              name={`payers.${index}.share`}
            />
          </div>
          {payers.fields.length > 1 && (
            <IconButton
              icon={TrashBin}
              label={t('removePayer', { name: form.getValues(`payers.${index}.name`) })}
              size="sm"
              variant="tertiary"
              onPress={() => {
                payers.remove(index);
              }}
            />
          )}
        </div>
      ))}
      {problem && (
        <Paragraph className="text-danger" size="sm">
          {problem}
        </Paragraph>
      )}
      {payers.fields.length < MAX_PAYERS && (
        <Button
          className="self-start"
          size="sm"
          variant="secondary"
          onPress={() => {
            payers.append({ name: '', share: '' });
          }}
        >
          <Plus aria-hidden />
          {t('addPayer')}
        </Button>
      )}
    </fieldset>
  );
}
