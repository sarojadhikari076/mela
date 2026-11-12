import { describe, expect, it } from 'vitest';

import { deriveKey, open, seal } from './sealed-text.js';

const SECRET = 'a-test-secret-that-is-at-least-32-characters';
const key = deriveKey(SECRET, 'payout-account');
const ORG = 'org-1';

describe('sealing a secret at rest', () => {
  it('opens to what was sealed', () => {
    expect(open(key, seal(key, '01234567890123', ORG), ORG)).toBe('01234567890123');
  });

  it('seals the same text differently each time, so equal accounts look unrelated', () => {
    expect(seal(key, '0123', ORG)).not.toBe(seal(key, '0123', ORG));
  });

  it("refuses to open on another organisation's row", () => {
    const sealed = seal(key, '0123', ORG);

    expect(() => open(key, sealed, 'org-2')).toThrow();
  });

  it('refuses a value changed in the database', () => {
    const [version, iv, tag, body = ''] = seal(key, '0123456789', ORG).split('.');
    const flipped = `${body.startsWith('A') ? 'B' : 'A'}${body.slice(1)}`;

    expect(() => open(key, [version, iv, tag, flipped].join('.'), ORG)).toThrow();
  });

  it('refuses a key derived for another purpose, or from another secret', () => {
    const sealed = seal(key, '0123', ORG);

    expect(() => open(deriveKey(SECRET, 'something-else'), sealed, ORG)).toThrow();
    expect(() => open(deriveKey(`${SECRET}!`, 'payout-account'), sealed, ORG)).toThrow();
  });

  it('refuses something that was never sealed', () => {
    expect(() => open(key, '0123456789', ORG)).toThrow('Not a sealed value');
    expect(() => open(key, 'v2.a.b.c', ORG)).toThrow('Not a sealed value');
  });
});
