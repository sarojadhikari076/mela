import { createHmac, randomInt } from 'node:crypto';

import { LOOKUP_CODE_ALPHABET, LOOKUP_CODE_LENGTH, type LookupContact } from '@mela/contracts';

const DIGITS = 10;

/** The address or the number, as it is hashed and compared. */
export function contactValue(contact: LookupContact): string {
  return 'email' in contact ? contact.email : contact.phone;
}

/**
 * By email, letters too, because attempts are limited per code and a new code can always be asked
 * for. By SMS, digits alone, which a phone's keypad types and its one-time-code autofill reads
 * (decision 455). Both are six characters, so one schema reads either.
 */
export function newLookupCode(contact: LookupContact): string {
  const alphabet = 'email' in contact ? LOOKUP_CODE_ALPHABET : null;

  return Array.from({ length: LOOKUP_CODE_LENGTH }, () =>
    alphabet === null ? String(randomInt(DIGITS)) : alphabet[randomInt(alphabet.length)],
  ).join('');
}

/**
 * What the code is for. It goes into both hashes, so one contact can have a live code for each
 * purpose as separate rows of `ticket_lookup` under its existing unique constraint, and a code
 * sent for one purpose can never be spent on the other.
 *
 * `privacy` opens a copy of someone's record and `erasure` destroys it, so they are deliberately
 * separate: a code asked for to download a file cannot be talked out of someone and spent on the
 * irreversible half. `family` proves a palace family's number for their booking's page (decision
 * 922), and opens nothing a buyer's code does. `account` proves a contact for a buyer account (ADR
 * 0012), which a code asked for Find my tickets can't be spent on. `deletion` closes a buyer account
 * and erases all it reaches (decision 1048), which a code asked for to erase one address can't.
 */
export const LOOKUP_PURPOSES = [
  'tickets',
  'privacy',
  'erasure',
  'family',
  'account',
  'deletion',
] as const;

export type LookupPurpose = (typeof LOOKUP_PURPOSES)[number];

/**
 * The row a contact's code lives in. An email's hash is what it was before phones (decision 455),
 * so a code emailed before a deploy still works after it; a phone's has its own prefix, so an
 * address and a number can never share a row.
 */
export function hashLookupContact(
  contact: LookupContact,
  secret: string,
  purpose: LookupPurpose,
): string {
  const kind = 'email' in contact ? 'lookup-email' : 'lookup-phone';

  return createHmac('sha256', secret)
    .update(`${kind}:${purpose}:${contactValue(contact)}`)
    .digest('hex');
}

/** Tied to the contact, so a code sent to one person proves nothing for another. */
export function hashLookupCode(
  contact: LookupContact,
  code: string,
  secret: string,
  purpose: LookupPurpose,
): string {
  return createHmac('sha256', secret)
    .update(`lookup-code:${purpose}:${contactValue(contact)}:${code}`)
    .digest('hex');
}
