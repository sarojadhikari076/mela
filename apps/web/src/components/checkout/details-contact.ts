import {
  DEFAULT_COUNTRY,
  homeSmsCountryOf,
  SMS_COUNTRY_CODES,
  SMS_DIAL_CODES,
  type CheckoutDetails,
  type CheckoutView,
  type SmsCountry,
} from '@mela/contracts';

/**
 * The number as the API would store it, `+9779812345678`, near enough to tell whether the buyer
 * is still looking at the number they proved. The API reads numbers with metadata too large for
 * this page (decision 454), so it decides what is a mobile; this only compares.
 */
export function asStored(typed: string, country: SmsCountry): string {
  const digits = typed.replace(/\D/g, '');

  if (/^\s*(\+|00)/.test(typed)) {
    return `+${digits.replace(/^00/, '')}`;
  }

  // A number written at home drops its trunk zero after the country code: 07400 → +44 7400.
  return `+${SMS_DIAL_CODES[country]}${digits.replace(/^0+/, '')}`;
}

/**
 * A problem with SMS sits on the checkbox, not the phone field, so it shows when the buyer presses
 * Continue rather than the moment they leave the phone field to ask for a code.
 */
type ContactProblem = {
  field: 'email' | 'phoneChannel';
  key: 'errors.email' | 'sms.confirmFirst';
};

type Contact = Pick<CheckoutDetails, 'email' | 'phone' | 'phoneCountry' | 'phoneChannel'>;

/**
 * What the API will refuse when payment starts (`CONTACT_REQUIRED`), said here first: an email,
 * unless tickets go by SMS to the number the buyer has proved (decision 453).
 */
export function contactProblemOf(
  { email, phone, phoneCountry, phoneChannel }: Contact,
  provedNumber: string | null,
): ContactProblem | null {
  if (phoneChannel === 'SMS') {
    return provedNumber !== null && asStored(phone, phoneCountry ?? 'NP') === provedNumber
      ? null
      : { field: 'phoneChannel', key: 'sms.confirmFirst' };
  }

  return email === '' ? { field: 'email', key: 'errors.email' } : null;
}

/**
 * Where the phone field starts: the country of a number already proved, else the event currency's
 * own country, as most buyers are there. `+1` reads as the US, which Canada shares.
 */
export function phoneCountryFor({ phone, isPhoneVerified, sms, total }: CheckoutView): SmsCountry {
  const proved = isPhoneVerified
    ? SMS_COUNTRY_CODES.find((country) => phone.startsWith(`+${SMS_DIAL_CODES[country]}`))
    : undefined;

  return proved ?? sms?.homeCountry ?? homeSmsCountryOf(total.currency) ?? 'GB';
}

/**
 * The buyer's own once they have saved one. Before that, Nepal for a rupee event and the default
 * elsewhere: a new checkout's row says `GB` until the details step writes it.
 */
export function countryFor({
  firstName,
  country,
  total,
}: CheckoutView): CheckoutDetails['country'] {
  if (firstName === '' && total.currency === 'NPR') {
    return 'NP';
  }

  return (country || DEFAULT_COUNTRY) as CheckoutDetails['country'];
}
