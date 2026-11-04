import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

/** The order code's alphabet, because people read references out at an information tent. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LENGTH = 6;

export function newIssueReference(): string {
  const letters = Array.from({ length: LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]);

  return `IR-${letters.join('')}`;
}

function signature(id: string, linkVersion: number, secret: string): Buffer {
  return createHmac('sha256', secret)
    .update(`issue:${id}:${String(linkVersion)}`)
    .digest();
}

/**
 * The reporter has no account, so their link proves the report is theirs. Every email can rebuild
 * it, so nothing secret is stored, and raising `linkVersion` replaces one that leaked (decision 266).
 */
export function signIssue(id: string, linkVersion: number, secret: string): string {
  return signature(id, linkVersion, secret).toString('base64url');
}

export function verifyIssue(
  id: string,
  linkVersion: number,
  token: string,
  secret: string,
): boolean {
  const expected = signature(id, linkVersion, secret);
  const actual = Buffer.from(token, 'base64url');

  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
