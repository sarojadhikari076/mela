import { createHmac, timingSafeEqual } from 'node:crypto';

function signature(id: string, secret: string): Buffer {
  return createHmac('sha256', secret).update(`checkout:${id}`).digest();
}

/** Worked out rather than stored, so a double click gets the same token back. */
export function signCheckout(id: string, secret: string): string {
  return signature(id, secret).toString('base64url');
}

export function verifyCheckout(id: string, token: string, secret: string): boolean {
  const expected = signature(id, secret);
  const actual = Buffer.from(token, 'base64url');

  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
