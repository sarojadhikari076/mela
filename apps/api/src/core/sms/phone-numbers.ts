import { SMS_COUNTRY_CODES, type SmsCountry } from '@mela/contracts';
import { parsePhoneNumberFromString } from 'libphonenumber-js/mobile';

/**
 * What libphonenumber's mobile rules say a typed number is, on the server only: the metadata is
 * too large for the storefront (decision 454). `FIXED_LINE_OR_MOBILE` is how it answers for the
 * US and Canada, where the two share number ranges.
 */
const MOBILE_TYPES: ReadonlySet<string> = new Set(['MOBILE', 'FIXED_LINE_OR_MOBILE']);

/**
 * Guernsey, Jersey and the Isle of Man share the UK's +44, and its mobile networks and prices. The
 * other countries that share +1 with the US and Canada are not folded in: Caribbean numbers are a
 * favourite of SMS fraud.
 */
const TEXTED_AS: Readonly<Record<string, SmsCountry>> = { GG: 'GB', JE: 'GB', IM: 'GB' };

/** The listed country a parsed number counts as, or null. */
function smsCountryFor(country: string | undefined): SmsCountry | null {
  if (country === undefined) {
    return null;
  }

  const listed = TEXTED_AS[country] ?? country;

  return (SMS_COUNTRY_CODES as readonly string[]).includes(listed) ? (listed as SmsCountry) : null;
}

/**
 * The number as Mela stores and texts it (`+9779812345678`), or null unless it is a valid mobile
 * in a country Mela texts. `country` is the phone field's, for a number typed without `+`; one
 * typed with `+` says its own. So nobody can make Mela text a landline, a premium number or a
 * country it can't price, which is how SMS fraud spends a company's money.
 */
export function toTextableNumber(typed: string, country: SmsCountry): string | null {
  const parsed = parsePhoneNumberFromString(typed, country);
  const type = parsed?.getType();

  if (!parsed?.isValid() || !smsCountryFor(parsed.country) || !type || !MOBILE_TYPES.has(type)) {
    return null;
  }

  return parsed.number;
}

/** The listed country a stored number is in, or null for anything Mela would not text. */
export function smsCountryOf(stored: string): SmsCountry | null {
  const parsed = parsePhoneNumberFromString(stored);

  return parsed?.isValid() ? smsCountryFor(parsed.country) : null;
}

/**
 * The ways a stored number may have been written in free text, for erasure to find it (doc 09):
 * as stored, and in its country's own form with and without spaces, such as `+447400123456`,
 * `07400 123456` and `07400123456`. Just the number itself when it can't be read.
 */
export function spellingsOf(stored: string): string[] {
  const parsed = parsePhoneNumberFromString(stored);

  if (!parsed) {
    return [stored];
  }

  const national = parsed.formatNational();

  return [...new Set([stored, national, national.replace(/\D/g, ''), parsed.nationalNumber])];
}
