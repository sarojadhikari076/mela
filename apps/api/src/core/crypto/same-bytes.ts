import { timingSafeEqual } from 'node:crypto';

/**
 * Whether a token, code or signature someone gave is the one expected, compared in constant time,
 * so how long a refusal takes says nothing about how much of a guess was right (decision 1067). A
 * length is no secret, and `timingSafeEqual` throws on unequal lengths, so those are simply
 * unequal. Every such check in the API goes through here, and lint refuses `timingSafeEqual`
 * anywhere else.
 */
export function sameBytes(given: Uint8Array, expected: Uint8Array): boolean {
  return given.length === expected.length && timingSafeEqual(given, expected);
}
