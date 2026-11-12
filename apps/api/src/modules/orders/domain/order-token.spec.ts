import { describe, expect, it } from 'vitest';

import { signOrder, signOrderLink, verifyOrder } from './order-token.js';

const SECRET = 'a-secret-that-is-long-enough-for-hmac-1234';
const ORDER = '019a0000-0000-7000-8000-000000000001';
const OTHER = '019a0000-0000-7000-8000-000000000002';

describe('order tokens', () => {
  it('opens an order with the full token an email carries', () => {
    expect(verifyOrder(ORDER, signOrder(ORDER, SECRET), SECRET)).toBe(true);
  });

  it('opens an order with the short token an SMS carries, which is 16 characters', () => {
    const link = signOrderLink(ORDER, SECRET);

    expect(link).toHaveLength(16);
    expect(verifyOrder(ORDER, link, SECRET)).toBe(true);
  });

  it('opens no other order with either', () => {
    expect(verifyOrder(OTHER, signOrder(ORDER, SECRET), SECRET)).toBe(false);
    expect(verifyOrder(OTHER, signOrderLink(ORDER, SECRET), SECRET)).toBe(false);
  });

  it('is not the full token cut short, so one cannot be made from the other', () => {
    const full = Buffer.from(signOrder(ORDER, SECRET), 'base64url');

    expect(verifyOrder(ORDER, full.subarray(0, 12).toString('base64url'), SECRET)).toBe(false);
  });

  it('refuses a token of any other length', () => {
    expect(verifyOrder(ORDER, '', SECRET)).toBe(false);
    expect(verifyOrder(ORDER, signOrderLink(ORDER, SECRET).slice(0, 15), SECRET)).toBe(false);
  });
});
