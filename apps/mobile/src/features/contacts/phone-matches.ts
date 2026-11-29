import type { Contact } from '@mela/contracts';

import type { PhonePerson } from './phone-people';

/** The last ten digits of a number, which is how a mobile typed any way meets one kept as E.164. */
const lastDigits = (phone: string) => phone.replace(/\D/g, '').slice(-10);

/**
 * The people from the phone already kept as contacts, by mobile or address, so the list can show
 * them as kept. Only a hint: the API decides what is already kept when they are sent.
 */
export function keptAlready(
  people: readonly PhonePerson[],
  contacts: readonly Contact[],
): Set<string> {
  const phones = new Set(contacts.flatMap(({ phone }) => (phone ? [lastDigits(phone)] : [])));
  const emails = new Set(contacts.flatMap(({ email }) => (email ? [email] : [])));

  return new Set(
    people
      .filter(
        ({ phone, email }) =>
          (phone !== '' && phones.has(lastDigits(phone))) || (email !== '' && emails.has(email)),
      )
      .map(({ id }) => id),
  );
}
