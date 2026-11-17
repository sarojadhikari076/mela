import { createHmac, timingSafeEqual } from 'node:crypto';

/** 96 bits, as an order's SMS link carries: past guessing, and short enough for a text. */
const LINK_BYTES = 12;

function signature(id: string, secret: string): Buffer {
  return createHmac('sha256', secret)
    .update(`booking-quote:${id}`)
    .digest()
    .subarray(0, LINK_BYTES);
}

/**
 * What opens a quote's page for the family (doc 22, P1e): signed rather than stored, so the
 * manager can share the same link again, and in the link's fragment, so no server logs it.
 */
export function signQuote(id: string, secret: string): string {
  return signature(id, secret).toString('base64url');
}

export function verifyQuote(id: string, token: string, secret: string): boolean {
  const actual = Buffer.from(token, 'base64url');
  const expected = signature(id, secret);

  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
