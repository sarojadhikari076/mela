import { createHmac, randomInt } from 'node:crypto';

import { LOOKUP_CODE_ALPHABET, LOOKUP_CODE_LENGTH } from '@ticketpulse/contracts';

/** Letters too, because attempts are limited per code and a new code can always be asked for. */
export function newLookupCode(): string {
  return Array.from(
    { length: LOOKUP_CODE_LENGTH },
    () => LOOKUP_CODE_ALPHABET[randomInt(LOOKUP_CODE_ALPHABET.length)],
  ).join('');
}

export function hashLookupEmail(email: string, secret: string): string {
  return createHmac('sha256', secret).update(`lookup-email:${email}`).digest('hex');
}

/** Tied to the address, so a code sent to one person proves nothing for another. */
export function hashLookupCode(email: string, code: string, secret: string): string {
  return createHmac('sha256', secret).update(`lookup-code:${email}:${code}`).digest('hex');
}
