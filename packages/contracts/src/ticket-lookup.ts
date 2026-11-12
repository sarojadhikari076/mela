import { z } from 'zod';

import { LANGUAGES } from './languages.js';
import { ORDER_STATUSES } from './order-status.js';
import { smsNumberFields, type SmsCountry } from './phone.js';

/**
 * Finding one's tickets with a code sent to the email or the mobile they bought with, apart from
 * the rest of checkout's schemas: a module's schemas are built when it loads, so a page that asks
 * only for a code would otherwise carry checkout's whole vocabulary to the browser (doc 11's
 * find-tickets budget).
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

/** Letters and digits by email; digits alone by SMS, which a phone's keypad types (decision 455). */
export const lookupCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .length(LOOKUP_CODE_LENGTH, `Enter the ${String(LOOKUP_CODE_LENGTH)} characters we sent you`);

/** Who is asking: an address, or a mobile with the country its field was set to. */
export type LookupContactInput = { email: string } | { phone: string; country: SmsCountry };

/** A contact once the API has read it: an address, or a mobile as E.164 (`+9779812345678`). */
export type LookupContact = { email: string } | { phone: string };

type ContactFields = {
  email?: string | undefined;
  phone?: string | undefined;
  country?: SmsCountry | undefined;
};

/** What is wrong with the contact a request names, read loosely so any request shape fits. */
function contactProblem({
  email,
  phone,
  country,
}: Partial<Record<'email' | 'phone' | 'country', unknown>>): {
  path: string[];
  message: string;
} | null {
  if (email !== undefined && (phone !== undefined || country !== undefined)) {
    return { path: [], message: 'Give an email or a mobile, not both' };
  }

  if (email === undefined && (phone === undefined || country === undefined)) {
    return {
      path: [phone === undefined ? 'email' : 'country'],
      message: 'Enter an email address, or a mobile number and its country',
    };
  }

  return null;
}

/**
 * The same fields beside either an email, or a mobile with its country, never both and never
 * neither. One object rather than a union of two, because a request body becomes a DTO class and a
 * class can't extend a union; `lookupContactOf` gives the caller the union back. The API reads the
 * mobile and finds only orders it was proved on (decision 455).
 */
export function byContact<Shape extends z.ZodRawShape>(shape: Shape) {
  return z
    .strictObject({
      email: lookupEmailSchema.optional(),
      phone: smsNumberFields.phone.optional(),
      country: smsNumberFields.country.optional(),
      ...shape,
    })
    .superRefine((value, context) => {
      const problem = contactProblem(value);

      if (problem) {
        context.addIssue({ code: 'custom', ...problem });
      }
    });
}

/** The contact a parsed request names, which `byContact` has already held to exactly one. */
export function lookupContactOf({ email, phone, country }: ContactFields): LookupContactInput {
  if (email !== undefined) {
    return { email };
  }

  if (phone === undefined || country === undefined) {
    throw new TypeError('A lookup names an email or a mobile with its country');
  }

  return { phone, country };
}

export const requestTicketLookupSchema = byContact({
  /** The page's, so the code arrives in the language it will be typed into (decision 440). */
  language: z.enum(LANGUAGES).optional(),
});

export const verifyTicketLookupSchema = byContact({ code: lookupCodeSchema });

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
