import { LOOKUP_CODE_ALPHABET, LOOKUP_CODE_LENGTH } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import {
  hashLookupCode,
  hashLookupContact,
  LOOKUP_PURPOSES,
  newLookupCode,
} from './lookup-code.js';

const ADA = { email: 'ada@example.com' };
const EVE = { email: 'eve@example.com' };
const PHONE = { phone: '+9779812345678' };

describe('lookup codes', () => {
  it('by email, uses only characters that are hard to misread', () => {
    const code = newLookupCode(ADA);

    expect(code).toHaveLength(LOOKUP_CODE_LENGTH);
    expect(code).toMatch(new RegExp(`^[${LOOKUP_CODE_ALPHABET}]+$`));
  });

  it('by SMS, is six digits a keypad types', () => {
    for (let index = 0; index < 50; index += 1) {
      expect(newLookupCode(PHONE)).toMatch(/^\d{6}$/);
    }
  });

  it('ties a code to its contact and the secret', () => {
    const hash = hashLookupCode(ADA, 'ABC234', 'secret', 'tickets');

    expect(hash).not.toBe(hashLookupCode(EVE, 'ABC234', 'secret', 'tickets'));
    expect(hash).not.toBe(hashLookupCode(ADA, 'ABC234', 'other', 'tickets'));
    expect(hashLookupContact(ADA, 'secret', 'tickets')).not.toContain('ada');
    expect(hashLookupContact(PHONE, 'secret', 'tickets')).not.toContain('9812345678');
  });

  it('keeps an email’s row where it was before phones, so a code sent before a deploy works', () => {
    // The hash `hashLookupEmail` gave before decision 455, for this address and purpose.
    expect(hashLookupContact(ADA, 'secret', 'tickets')).toBe(
      '13ee767ab9d6f80df16c05fead08a6257b5e7dd983a5ab5859a0175d3fdb28fe',
    );
  });

  it('never shares a row between an address and a number', () => {
    expect(hashLookupContact({ email: '+9779812345678' }, 'secret', 'tickets')).not.toBe(
      hashLookupContact(PHONE, 'secret', 'tickets'),
    );
  });

  /**
   * The point of the purpose. A code sent to find someone's tickets must not open their whole
   * record, and the two live as separate rows of one table keyed by these hashes.
   */
  it('ties a code to its purpose, so one cannot be spent as the other', () => {
    expect(hashLookupCode(ADA, 'ABC234', 'secret', 'tickets')).not.toBe(
      hashLookupCode(ADA, 'ABC234', 'secret', 'privacy'),
    );
    expect(hashLookupContact(ADA, 'secret', 'tickets')).not.toBe(
      hashLookupContact(ADA, 'secret', 'privacy'),
    );
  });

  it('keeps every purpose distinct from every other', () => {
    for (const contact of [ADA, PHONE]) {
      const hashes = LOOKUP_PURPOSES.map((purpose) =>
        hashLookupContact(contact, 'secret', purpose),
      );

      expect(new Set(hashes).size).toBe(LOOKUP_PURPOSES.length);
    }
  });
});
