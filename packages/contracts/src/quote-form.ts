import { z } from 'zod';

import type { BookingView, QuoteInput } from './bookings.js';
import { MAX_PLATES, type VenueSetup } from './venues.js';

/** The choice of a quote for the hall alone, with no package. */
export const HALL_ONLY = 'hall-only';

const RUPEES = 100;
const WHOLE = /^\d{1,7}$/;

/** The words a wrong field says, in the person's language. */
export type QuoteFormWords = (key: 'platesInvalid' | 'discountInvalid') => string;

/**
 * A quote from the price card as a manager chooses it (doc 22, P1e): a package and its plates, or
 * the hall alone, the add-ons and any discount agreed on the phone, in whole rupees. The server
 * prices it; the dashboard's form and Mela Business's check the choice alike (decision 998).
 */
export const quoteFormSchema = (say: QuoteFormWords) =>
  z.object({
    packageId: z.string(),
    plates: z
      .string()
      .trim()
      .refine((value) => WHOLE.test(value) && Number(value) <= MAX_PLATES, say('platesInvalid')),
    addOnIds: z.array(z.string()),
    discount: z
      .string()
      .trim()
      .refine((value) => value === '' || WHOLE.test(value), say('discountInvalid')),
  });

export type QuoteValues = z.infer<ReturnType<typeof quoteFormSchema>>;

/** The package the last quote chose, if it is still on the card; else the card's first. */
function startingPackage(booking: BookingView, setup: VenueSetup): string {
  const last = booking.quote?.input;

  if (last && last.packageId === null) {
    return HALL_ONLY;
  }

  const kept = setup.packages.find(({ id }) => id === last?.packageId);

  return kept?.id ?? setup.packages[0]?.id ?? HALL_ONLY;
}

/** Where the next quote starts: the last one's choices, or the guests the family gave. */
export function startingQuote(booking: BookingView, setup: VenueSetup): QuoteValues {
  const last = booking.quote?.input;
  const discount = last?.discountMinor ?? 0;

  return {
    packageId: startingPackage(booking, setup),
    plates: String(last?.plates ?? booking.guests ?? 0),
    addOnIds: last?.addOns.map(({ id }) => id) ?? [],
    discount: discount > 0 ? String(discount / RUPEES) : '',
  };
}

/** The choice as the API takes it. */
export function quoteBody(values: QuoteValues): QuoteInput {
  return {
    packageId: values.packageId === HALL_ONLY ? null : values.packageId,
    plates: Number(values.plates),
    addOns: values.addOnIds.map((id) => ({ id, quantity: 1 })),
    discountMinor: values.discount === '' ? 0 : Number(values.discount) * RUPEES,
  };
}
