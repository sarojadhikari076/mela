import { describe, expect, it } from 'vitest';

import { redactFailure } from './redact.js';

describe('redactFailure', () => {
  it.each([
    ['Invalid API Key provided: sk_test_**********_key', 'Invalid API Key provided: [key removed]'],
    ['used sk_live_51Habc and whsec_test_abc', 'used [key removed] and [key removed]'],
    ['Authorization: Bearer abc.def-ghi', 'Authorization: Bearer [removed]'],
  ])('removes keys from %s', (reason, expected) => {
    expect(redactFailure(reason)).toBe(expected);
  });

  it('cuts a long reason short', () => {
    expect(redactFailure('x'.repeat(900))).toHaveLength(501);
  });
});
