import { randomInt } from 'node:crypto';

/** Nothing that reads like another letter or number, because people read these out at the door. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LENGTH = 6;

export function newOrderCode(): string {
  const letters = Array.from({ length: LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]);

  return `TP-${letters.join('')}`;
}
