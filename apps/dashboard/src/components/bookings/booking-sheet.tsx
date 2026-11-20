'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { bookingsControllerLogEnquiry } from '@mela/api-client';
import {
  type Slot,
  enquiryFormSchema,
  familyBody,
  NEW_ENQUIRY,
  type EnquiryValues,
} from '@mela/contracts';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { useVenueCall, VenueSheet, type SheetWord } from '../../shared/forms/venue-sheet';

import { EnquiryFields } from './enquiry-fields';

/** The sheet's own words, by the keys `VenueSheet` asks for. */
export type SheetWords = Partial<Record<SheetWord, string>>;

export const wordsFrom = (words: SheetWords) => (key: SheetWord) => words[key] ?? '';

export type EnquirySheetProps = {
  organizationId: string;
  /** With a slot, the family is held on it or waitlisted for it; without, only logged. */
  slot: Slot | null;
  then: 'NOTHING' | 'HOLD' | 'WAITLIST';
  words: SheetWords;
  /** Above the form: what the slot is and who has it. */
  children?: ReactNode;
  onClose: () => void;
};

/**
 * Logs a family in one step (doc 22, P1d): from the bookings page as an enquiry, from a free slot
 * on the calendar with the hall held, or from a taken one on its waitlist. One request, so a hold
 * the database refuses leaves no enquiry behind and the manager sees why at once.
 */
export function EnquirySheet({
  organizationId,
  slot,
  then,
  words,
  children,
  onClose,
}: EnquirySheetProps) {
  const t = useTranslations('bookings.enquiry');
  const call = useVenueCall();
  const form = useForm<EnquiryValues>({
    resolver: zodResolver(enquiryFormSchema(t)),
    defaultValues: NEW_ENQUIRY,
    mode: 'onTouched',
  });

  function send(values: EnquiryValues) {
    return call(() =>
      bookingsControllerLogEnquiry({
        client: browserApi,
        path: { orgId: organizationId },
        body: { ...familyBody(values), source: values.source, slot, then },
      }),
    );
  }

  return (
    <VenueSheet isNew form={form} send={send} words={wordsFrom(words)} onClose={onClose}>
      {children}
      <EnquiryFields control={form.control} />
    </VenueSheet>
  );
}
