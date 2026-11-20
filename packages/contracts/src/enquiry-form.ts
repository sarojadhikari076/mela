import { z } from 'zod';

import {
  BOOKING_OCCASIONS,
  BOOKING_SOURCES,
  FAMILY_NAME_MAX_LENGTH,
  type BookingDetailsInput,
  type BookingView,
} from './bookings.js';
import { MAX_PLATES } from './venues.js';

/** The words a wrong field says, in the person's language, by the form's own keys. */
export type EnquiryFormWords = (key: 'nameRequired' | 'guestsInvalid') => string;

/**
 * The family as a manager takes it down from a call or chat (doc 22, P1d): a name, the number if
 * they gave one, the occasion and roughly how many guests. The fields as typed, so the dashboard's
 * form and Mela Business's check them alike (decision 996); `familyBody` turns them into what the
 * API takes, and the API checks that again.
 */
export const enquiryFormSchema = (say: EnquiryFormWords) =>
  z.object({
    familyName: z.string().trim().min(1, say('nameRequired')).max(FAMILY_NAME_MAX_LENGTH),
    phone: z.string().trim().max(40),
    occasion: z.enum(BOOKING_OCCASIONS),
    source: z.enum(BOOKING_SOURCES),
    guests: z
      .string()
      .trim()
      .refine((value) => value === '' || /^\d{1,4}$/.test(value), say('guestsInvalid'))
      .refine((value) => value === '' || (Number(value) >= 1 && Number(value) <= MAX_PLATES), {
        message: say('guestsInvalid'),
      }),
    notes: z.string().max(1_000),
  });

export type EnquiryValues = z.infer<ReturnType<typeof enquiryFormSchema>>;

/** Occasion and source start on the commonest answers, so a wedding enquiry by phone is a name. */
export const NEW_ENQUIRY: EnquiryValues = {
  familyName: '',
  phone: '',
  occasion: 'WEDDING',
  source: 'CALL',
  guests: '',
  notes: '',
};

export function enquiryValuesOf(booking: BookingView): EnquiryValues {
  return {
    familyName: booking.familyName,
    phone: booking.phone ?? '',
    occasion: booking.occasion,
    source: booking.source,
    guests: booking.guests === null ? '' : String(booking.guests),
    notes: booking.notes,
  };
}

/** The family's fields as the API takes them. Every venue in P1 is in Nepal (decision 693). */
export function familyBody(values: EnquiryValues): BookingDetailsInput {
  return {
    familyName: values.familyName,
    phone: values.phone,
    country: 'NP',
    occasion: values.occasion,
    guests: values.guests === '' ? null : Number(values.guests),
    notes: values.notes,
  };
}
