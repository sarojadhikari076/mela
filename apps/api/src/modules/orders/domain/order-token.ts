import { createHmac, timingSafeEqual } from 'node:crypto';

function signature(id: string, secret: string): Buffer {
  return createHmac('sha256', secret).update(`order:${id}`).digest();
}

/** A guest has no account, so this link is what proves the order is theirs. */
export function signOrder(id: string, secret: string): string {
  return signature(id, secret).toString('base64url');
}

export function verifyOrder(id: string, token: string, secret: string): boolean {
  const expected = signature(id, secret);
  const actual = Buffer.from(token, 'base64url');

  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
