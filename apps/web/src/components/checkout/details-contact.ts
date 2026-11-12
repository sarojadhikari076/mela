import {
  DEFAULT_COUNTRY,
  toNepaliMobile,
  type CheckoutDetails,
  type CheckoutView,
} from '@mela/contracts';

type ContactRule = { offersEmail: boolean; provedNumber: string | null };

/**
 * A problem with SMS sits on the checkbox, not the phone field, so it shows when the buyer presses
 * Continue rather than the moment they leave the phone field to ask for a code.
 */
type ContactProblem = {
  field: 'email' | 'phoneChannel';
  key: 'errors.email' | 'sms.confirmFirst' | 'sms.onlyWay';
};

/**
 * What the API will refuse when payment starts (`CONTACT_REQUIRED`), said here first: an email
 * unless tickets go by SMS, and SMS only to the number the buyer has proved (decision 448).
 */
export function contactProblemOf(
  { email, phone, phoneChannel }: Pick<CheckoutDetails, 'email' | 'phone' | 'phoneChannel'>,
  { offersEmail, provedNumber }: ContactRule,
): ContactProblem | null {
  if (phoneChannel === 'SMS') {
    return toNepaliMobile(phone.replace(/[\s().-]/g, '')) === provedNumber
      ? null
      : { field: 'phoneChannel', key: 'sms.confirmFirst' };
  }

  if (!offersEmail) {
    return { field: 'phoneChannel', key: 'sms.onlyWay' };
  }

  return email === '' ? { field: 'email', key: 'errors.email' } : null;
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
