import { describe, expect, it } from 'vitest';

import { smsCountryOf, spellingsOf, toTextableNumber } from './phone-numbers.js';

describe('toTextableNumber', () => {
  it.each([
    ['9812345678', 'NP', '+9779812345678'],
    ['+977 981-234-5678', 'NP', '+9779812345678'],
    ['07400 123456', 'GB', '+447400123456'],
    ['+44 7400 123456', 'NP', '+447400123456'],
    ['0412 345 678', 'AU', '+61412345678'],
    ['(201) 555-0123', 'US', '+12015550123'],
    ['083 123 4567', 'IE', '+353831234567'],
    ['021 123 4567', 'NZ', '+64211234567'],
    // Guernsey, Jersey and the Isle of Man share the UK's +44 and are texted as the UK is.
    ['07911 123456', 'GB', '+447911123456'],
  ] as const)('reads %s in %s as %s', (typed, country, stored) => {
    expect(toTextableNumber(typed, country)).toBe(stored);
  });

  it.each([
    ['a landline', '020 7946 0000', 'GB'],
    ['a Nepali landline', '01 4412345', 'NP'],
    ['a premium number', '09 0901 0000', 'GB'],
    ['a country Mela does not text', '+91 98123 45678', 'GB'],
    ['a Caribbean number that shares +1', '+1 876 555 0123', 'US'],
    ['nonsense', '12', 'NP'],
    ['too long', '98123456789', 'NP'],
  ] as const)('refuses %s', (_what, typed, country) => {
    expect(toTextableNumber(typed, country)).toBeNull();
  });
});

describe('smsCountryOf', () => {
  it('says which listed country a stored number is in', () => {
    expect(smsCountryOf('+9779812345678')).toBe('NP');
    expect(smsCountryOf('+447400123456')).toBe('GB');
    expect(smsCountryOf('+12015550123')).toBe('US');
  });

  it('is null for a number Mela would not text', () => {
    expect(smsCountryOf('+919812345678')).toBeNull();
    expect(smsCountryOf('not a number')).toBeNull();
  });
});

describe('spellingsOf', () => {
  it('gives a number as stored and as people write it at home', () => {
    expect(spellingsOf('+447400123456')).toEqual([
      '+447400123456',
      '07400 123456',
      '07400123456',
      '7400123456',
    ]);
    expect(spellingsOf('+9779812345678')).toContain('9812345678');
  });

  it('gives back anything it cannot read as it is', () => {
    expect(spellingsOf('n/a')).toEqual(['n/a']);
  });
});
