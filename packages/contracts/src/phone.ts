import { z } from 'zod';

/**
 * Phone numbers and the countries Mela texts, on their own so a page that only finds tickets loads
 * this and not the whole of checkout (doc 11's find-tickets budget). Which numbers really are
 * mobiles is decided by the API, with metadata too large to ship to a browser (decision 454).
 */

/** E.164 allows 15 digits, and the shortest real numbers have about 7. */
/** Longer than any number with the punctuation people put in it, and nothing like a megabyte. */
const PHONE_MAX_LENGTH = 40;

const PHONE_PATTERN = /^\+?\d{7,15}$/;

/** A phone number as typed, less the spaces, dashes and brackets people put in. */
export const phoneSchema = z
  .string()
  .max(PHONE_MAX_LENGTH, `Use ${String(PHONE_MAX_LENGTH)} characters or fewer`)
  .transform((phone) => phone.replace(/[\s().-]/g, ''))
  .pipe(z.string().regex(PHONE_PATTERN, 'Enter a phone number, like 07700 900123'));

/**
 * Where Mela sends SMS (decision 454): Nepal through Sparrow, the rest through Twilio. Each is
 * priced under the fee and needs no sender registration Mela lacks; more join as each is checked.
 */
export const SMS_COUNTRY_CODES = ['NP', 'GB', 'IE', 'US', 'CA', 'AU', 'NZ'] as const;

export type SmsCountry = (typeof SMS_COUNTRY_CODES)[number];

/** What a number in each country starts with, after the `+`. */
export const SMS_DIAL_CODES: Readonly<Record<SmsCountry, string>> = {
  NP: '977',
  GB: '44',
  IE: '353',
  US: '1',
  CA: '1',
  AU: '61',
  NZ: '64',
};

/**
 * The country an event's own buyers are in, by its currency: where a phone field starts, and where
 * a number pays the fee at home rather than abroad (decision 453).
 */
const HOME_COUNTRIES: Readonly<Record<string, SmsCountry>> = { NPR: 'NP', GBP: 'GB', AUD: 'AU' };

export function homeSmsCountryOf(currency: string): SmsCountry | null {
  return HOME_COUNTRIES[currency] ?? null;
}

/** Whether a stored number (`+9779812345678`) is in the event currency's own country. */
export function isHomeNumber(phone: string, currency: string): boolean {
  const home = homeSmsCountryOf(currency);

  return home !== null && phone.startsWith(`+${SMS_DIAL_CODES[home]}`);
}

/** A number to text, as typed, with the country its phone field was set to. */
export const smsNumberFields = {
  phone: phoneSchema,
  country: z.enum(SMS_COUNTRY_CODES),
};

/**
 * The address an account made by a texted code is given until it adds a real one (decision 1034):
 * its mobile's digits at a domain that can never receive mail. No screen shows it (decision 1123).
 */
export const STAND_IN_EMAIL_DOMAIN = 'phone.invalid';

export function standInEmailOf(phone: string): string {
  return `${phone.replace(/^\+/, '')}@${STAND_IN_EMAIL_DOMAIN}`;
}

/** The mobile a stand-in address stands for, as `+9779812345678`; null for a real address. */
export function phoneOfStandIn(email: string): string | null {
  const [digits, domain] = email.split('@');

  return domain === STAND_IN_EMAIL_DOMAIN && digits && /^\d+$/.test(digits) ? `+${digits}` : null;
}
