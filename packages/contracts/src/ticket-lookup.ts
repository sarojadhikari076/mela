import { z } from 'zod';

import { LANGUAGES } from './languages.js';
import { ORDER_STATUSES } from './order-status.js';

/**
 * Finding one's tickets by email and an emailed code, apart from the rest of checkout's schemas: a
 * module's schemas are built when it loads, so a page that asks only for a code would otherwise
 * carry checkout's whole vocabulary to the browser (doc 11's find-tickets budget).
 */

/** No 0, O, 1, I or L, so a code read off a phone can't be misread. */
export const LOOKUP_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const LOOKUP_CODE_LENGTH = 6;

/** Exported because a privacy request proves an address the same way a ticket lookup does. */
export const lookupEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter an email address like you@example.com'));

export const lookupCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .length(LOOKUP_CODE_LENGTH, `Enter the ${String(LOOKUP_CODE_LENGTH)} characters we emailed`);

export const requestTicketLookupSchema = z.strictObject({
  email: lookupEmailSchema,
  /** The page's, so the code arrives in the language it will be typed into (decision 440). */
  language: z.enum(LANGUAGES).optional(),
});

export const verifyTicketLookupSchema = z.strictObject({
  email: lookupEmailSchema,
  code: lookupCodeSchema,
});

export const ticketLookupResultSchema = z.object({
  orders: z.array(
    z.object({
      code: z.string(),
      status: z.enum(ORDER_STATUSES),
      eventName: z.string(),
      startsAt: z.iso.datetime().nullable(),
      timezone: z.string(),
      venueName: z.string(),
      city: z.string(),
      /** Opens the order, as the link in its email does. Goes in the fragment. */
      token: z.string(),
    }),
  ),
});

export type RequestTicketLookup = z.infer<typeof requestTicketLookupSchema>;
export type VerifyTicketLookup = z.infer<typeof verifyTicketLookupSchema>;
export type TicketLookupResult = z.infer<typeof ticketLookupResultSchema>;
