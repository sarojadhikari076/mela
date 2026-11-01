import { describe, expect, it } from 'vitest';

import { signCheckout, verifyCheckout } from './checkout-token.js';

const ID = '01970000-0000-7000-8000-000000000001';
const OTHER = '01970000-0000-7000-8000-000000000002';

describe('checkout tokens', () => {
  it('proves one checkout, with one secret', () => {
    const token = signCheckout(ID, 'secret');

    expect(verifyCheckout(ID, token, 'secret')).toBe(true);
    expect(verifyCheckout(OTHER, token, 'secret')).toBe(false);
    expect(verifyCheckout(ID, token, 'another')).toBe(false);
    expect(verifyCheckout(ID, '', 'secret')).toBe(false);
  });
});
