import { createHmac, randomInt } from 'node:crypto';

import { LOOKUP_CODE_ALPHABET, LOOKUP_CODE_LENGTH } from '@ticketpulse/contracts';

/** Letters too, because attempts are limited per code and a new code can always be asked for. */
export function newLookupCode(): string {
  return Array.from(
    { length: LOOKUP_CODE_LENGTH },
    () => LOOKUP_CODE_ALPHABET[randomInt(LOOKUP_CODE_ALPHABET.length)],
  ).join('');
}

/**
 * What the code is for. It goes into both hashes, so one address can have a live code for each
 * purpose as separate rows of `ticket_lookup` under its existing unique constraint, and a code
 * emailed for one purpose can never be spent on the other.
 *
 * `privacy` opens a copy of someone's record and `erasure` destroys it, so they are deliberately
 * separate: a code asked for to download a file cannot be talked out of someone and spent on the
 * irreversible half.
 */
export const LOOKUP_PURPOSES = ['tickets', 'privacy', 'erasure'] as const;

export type LookupPurpose = (typeof LOOKUP_PURPOSES)[number];

export function hashLookupEmail(email: string, secret: string, purpose: LookupPurpose): string {
  return createHmac('sha256', secret).update(`lookup-email:${purpose}:${email}`).digest('hex');
}

/** Tied to the address, so a code sent to one person proves nothing for another. */
export function hashLookupCode(
  email: string,
  code: string,
  secret: string,
  purpose: LookupPurpose,
): string {
  return createHmac('sha256', secret)
    .update(`lookup-code:${purpose}:${email}:${code}`)
    .digest('hex');
}
