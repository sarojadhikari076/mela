import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * The family's link to a receipt (decision 725): the receipt's id and a key only Mela can make,
 * so a guessed or changed id opens nothing. Twelve bytes of an HMAC, sixteen characters, short
 * enough for an SMS, as an order's texted link is (decision 448). It goes after the `#`, so no
 * server along the way logs it.
 */
const BYTES = 12;

export function signReceipt(receiptId: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(`receipt:${receiptId}`)
    .digest()
    .subarray(0, BYTES)
    .toString('base64url');
}

export function verifyReceipt(receiptId: string, token: string, secret: string): boolean {
  const expected = Buffer.from(signReceipt(receiptId, secret));
  const given = Buffer.from(token);

  return given.length === expected.length && timingSafeEqual(given, expected);
}
