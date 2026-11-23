import {
  BOOKING_NOTES_MAX_LENGTH,
  keepsMoreCloserIn,
  type BookingTerms,
  type BookingTermsInput,
} from '@mela/contracts';
import { parsePercent, percentFieldText } from '@mela/i18n';
import type { useTranslations } from 'use-intl';
import { z } from 'zod';

const DAYS = /^\d{1,3}$/;

type TermsWords = ReturnType<typeof useTranslations<'venue.terms'>>;

/** The terms as typed: percentages and days as text, each cancellation rule a row. */
export const termsFormSchema = (t: TermsWords) => {
  const percent = z.string().refine((value) => parsePercent(value) !== null, t('percent'));
  const days = z.string().regex(DAYS, t('days'));

  return z
    .object({
      advance: percent,
      balanceDueDays: days,
      holdDays: days.refine((value) => Number(value) >= 1 && Number(value) <= 60, t('holdDays')),
      guaranteeDays: days.refine((value) => Number(value) <= 60, t('guaranteeDays')),
      cancellation: z.array(z.object({ daysBefore: days, keep: percent })),
      notes: z.string().max(BOOKING_NOTES_MAX_LENGTH),
    })
    .refine(
      ({ cancellation }) =>
        keepsMoreCloserIn(
          cancellation.map(({ daysBefore, keep }) => ({
            daysBefore: Number(daysBefore),
            keepBp: parsePercent(keep) ?? 0,
          })),
        ),
      { path: ['cancellation'], message: t('keepsMore') },
    );
};

export type TermsValues = z.infer<ReturnType<typeof termsFormSchema>>;

/**
 * What a new venue starts from, as the dashboard does: suggestions, not a norm, since no palace
 * doc 22 found publishes its deposit, balance date or cancellation terms.
 */
export const STARTING_TERMS: TermsValues = {
  advance: '30',
  balanceDueDays: '7',
  holdDays: '3',
  guaranteeDays: '3',
  cancellation: [
    { daysBefore: '30', keep: '10' },
    { daysBefore: '7', keep: '50' },
  ],
  notes: '',
};

export const termsValuesOf = (terms: BookingTerms): TermsValues => ({
  advance: percentFieldText(terms.advanceBp),
  balanceDueDays: String(terms.balanceDueDays),
  holdDays: String(terms.holdDays),
  guaranteeDays: String(terms.guaranteeDays),
  cancellation: terms.cancellation.map(({ daysBefore, keepBp }) => ({
    daysBefore: String(daysBefore),
    keep: percentFieldText(keepBp),
  })),
  notes: terms.notes,
});

/** The form back to what the API takes: shares in basis points, days as numbers. */
export const termsBody = (values: TermsValues): BookingTermsInput => ({
  advanceBp: parsePercent(values.advance) ?? 0,
  balanceDueDays: Number(values.balanceDueDays),
  holdDays: Number(values.holdDays),
  guaranteeDays: Number(values.guaranteeDays),
  cancellation: values.cancellation.map(({ daysBefore, keep }) => ({
    daysBefore: Number(daysBefore),
    keepBp: parsePercent(keep) ?? 0,
  })),
  notes: values.notes.trim(),
});
