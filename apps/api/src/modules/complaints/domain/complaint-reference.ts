import { randomInt } from 'node:crypto';

/** Nothing that reads like another letter or number, because people read these out on the phone. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LENGTH = 6;

/** `CMP-` and six letters and digits, which `complaint_reference_format` holds. */
export function newComplaintReference(): string {
  const letters = Array.from({ length: LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]);

  return `CMP-${letters.join('')}`;
}
