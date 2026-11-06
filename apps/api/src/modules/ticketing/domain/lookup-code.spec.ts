import { LOOKUP_CODE_ALPHABET, LOOKUP_CODE_LENGTH } from '@ticketpulse/contracts';
import { describe, expect, it } from 'vitest';

import { hashLookupCode, hashLookupEmail, LOOKUP_PURPOSES, newLookupCode } from './lookup-code.js';

describe('lookup codes', () => {
  it('uses only characters that are hard to misread', () => {
    const code = newLookupCode();

    expect(code).toHaveLength(LOOKUP_CODE_LENGTH);
    expect(code).toMatch(new RegExp(`^[${LOOKUP_CODE_ALPHABET}]+$`));
  });

  it('ties a code to its address and the secret', () => {
    const hash = hashLookupCode('ada@example.com', 'ABC234', 'secret', 'tickets');

    expect(hash).not.toBe(hashLookupCode('eve@example.com', 'ABC234', 'secret', 'tickets'));
    expect(hash).not.toBe(hashLookupCode('ada@example.com', 'ABC234', 'other', 'tickets'));
    expect(hashLookupEmail('ada@example.com', 'secret', 'tickets')).not.toContain('ada');
  });

  /**
   * The point of the purpose. A code emailed to find someone's tickets must not open their whole
   * record, and the two live as separate rows of one table keyed by these hashes.
   */
  it('ties a code to its purpose, so one cannot be spent as the other', () => {
    expect(hashLookupCode('ada@example.com', 'ABC234', 'secret', 'tickets')).not.toBe(
      hashLookupCode('ada@example.com', 'ABC234', 'secret', 'privacy'),
    );
    expect(hashLookupEmail('ada@example.com', 'secret', 'tickets')).not.toBe(
      hashLookupEmail('ada@example.com', 'secret', 'privacy'),
    );
  });

  it('keeps every purpose distinct from every other', () => {
    const hashes = LOOKUP_PURPOSES.map((purpose) =>
      hashLookupEmail('ada@example.com', 'secret', purpose),
    );

    expect(new Set(hashes).size).toBe(LOOKUP_PURPOSES.length);
  });
});
