import { randomInt } from 'node:crypto';

/** No I, L, O, 0 or 1, because these get read aloud and typed off a printed card. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/** About 852 billion to a prefix, so a code can't be found by guessing at the rate limit. */
const SUFFIX_LENGTH = 8;

function randomSuffix(): string {
  return Array.from({ length: SUFFIX_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
}

/** Unique among themselves. The database decides whether they clash with what's already there. */
export function generateCodes(prefix: string, quantity: number): string[] {
  const codes = new Set<string>();

  while (codes.size < quantity) {
    codes.add(`${prefix}-${randomSuffix()}`);
  }

  return [...codes];
}
