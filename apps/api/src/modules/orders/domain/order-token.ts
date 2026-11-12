import { createHmac, timingSafeEqual } from 'node:crypto';

/** 96 bits: far past guessing, and short enough to leave an SMS room for its words. */
const LINK_BYTES = 12;

function signature(id: string, secret: string, purpose = 'order'): Buffer {
  return createHmac('sha256', secret).update(`${purpose}:${id}`).digest();
}

/** A guest has no account, so this link is what proves the order is theirs. */
export function signOrder(id: string, secret: string): string {
  return signature(id, secret).toString('base64url');
}

/**
 * The shorter token an SMS carries (decision 448): 16 characters under a purpose of its own, so it
 * opens this order's tickets page and is no other token. It sits in the link's fragment, as the
 * full one does, so no server ever logs it.
 */
export function signOrderLink(id: string, secret: string): string {
  return signature(id, secret, 'order-link').subarray(0, LINK_BYTES).toString('base64url');
}

/** Either token opens the order: the email's full one, or the SMS's short one. */
export function verifyOrder(id: string, token: string, secret: string): boolean {
  const actual = Buffer.from(token, 'base64url');
  const expected =
    actual.length === LINK_BYTES
      ? signature(id, secret, 'order-link').subarray(0, LINK_BYTES)
      : signature(id, secret);

  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
