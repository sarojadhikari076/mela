import { LOOKUP_CODE_ALPHABET, LOOKUP_CODE_LENGTH } from '@ticketpulse/contracts';
import { describe, expect, it } from 'vitest';

import { hashLookupCode, hashLookupEmail, newLookupCode } from './lookup-code.js';

describe('lookup codes', () => {
  it('uses only characters that are hard to misread', () => {
    const code = newLookupCode();

    expect(code).toHaveLength(LOOKUP_CODE_LENGTH);
    expect(code).toMatch(new RegExp(`^[${LOOKUP_CODE_ALPHABET}]+$`));
  });

  it('ties a code to its address and the secret', () => {
    const hash = hashLookupCode('ada@example.com', 'ABC234', 'secret');

    expect(hash).not.toBe(hashLookupCode('eve@example.com', 'ABC234', 'secret'));
    expect(hash).not.toBe(hashLookupCode('ada@example.com', 'ABC234', 'other'));
    expect(hashLookupEmail('ada@example.com', 'secret')).not.toContain('ada');
  });
});
