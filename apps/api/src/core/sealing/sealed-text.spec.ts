import { randomBytes } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import {
  deriveKey,
  isCurrent,
  open,
  parseSealKeys,
  ringFor,
  seal,
  type SealKeyRing,
} from './sealed-text.js';

const SECRET = 'a-test-secret-that-is-at-least-32-characters';
const legacy = deriveKey(SECRET, 'payout-account');
const ORG = 'org-1';

/** The ring before any key of its own is set: every value is `v1.` under the derived key. */
const derivedOnly: SealKeyRing = { keys: [], legacy };

const newKey = (id: string) => ({ id, key: randomBytes(32) });

describe('sealing a secret at rest', () => {
  it('opens to what was sealed', () => {
    expect(open(derivedOnly, seal(derivedOnly, '01234567890123', ORG), ORG)).toBe('01234567890123');
  });

  it('seals the same text differently each time, so equal accounts look unrelated', () => {
    expect(seal(derivedOnly, '0123', ORG)).not.toBe(seal(derivedOnly, '0123', ORG));
  });

  it("refuses to open on another organisation's row", () => {
    const sealed = seal(derivedOnly, '0123', ORG);

    expect(() => open(derivedOnly, sealed, 'org-2')).toThrow();
  });

  it('refuses a value changed in the database', () => {
    const [version, iv, tag, body = ''] = seal(derivedOnly, '0123456789', ORG).split('.');
    const flipped = `${body.startsWith('A') ? 'B' : 'A'}${body.slice(1)}`;

    expect(() => open(derivedOnly, [version, iv, tag, flipped].join('.'), ORG)).toThrow();
  });

  it('refuses a key derived for another purpose, or from another secret', () => {
    const sealed = seal(derivedOnly, '0123', ORG);

    expect(() =>
      open({ keys: [], legacy: deriveKey(SECRET, 'something-else') }, sealed, ORG),
    ).toThrow();
    expect(() =>
      open({ keys: [], legacy: deriveKey(`${SECRET}!`, 'payout-account') }, sealed, ORG),
    ).toThrow();
  });

  it('refuses something that was never sealed', () => {
    expect(() => open(derivedOnly, '0123456789', ORG)).toThrow('Not a sealed value');
    expect(() => open(derivedOnly, 'v2.a.b.c', ORG)).toThrow('Not a sealed value');
  });
});

describe('a ring of keys of its own (decision 809)', () => {
  const k1 = newKey('k1');
  const ring: SealKeyRing = { keys: [k1], legacy };

  it('seals under the newest key, naming it, and opens it again', () => {
    const sealed = seal(ring, '0123456789', ORG);

    expect(sealed.startsWith('v2.k1.')).toBe(true);
    expect(open(ring, sealed, ORG)).toBe('0123456789');
  });

  it('still opens what the derived key sealed, so turning the ring on loses nothing', () => {
    const old = seal(derivedOnly, '0123456789', ORG);

    expect(open(ring, old, ORG)).toBe('0123456789');
  });

  it('opens what an older key sealed once a newer one goes first', () => {
    const old = seal(ring, '0123456789', ORG);
    const rotated: SealKeyRing = { keys: [newKey('k2'), k1], legacy };

    expect(open(rotated, old, ORG)).toBe('0123456789');
    expect(seal(rotated, '0123456789', ORG).startsWith('v2.k2.')).toBe(true);
  });

  it('opens a ring value without the server secret it used to need', () => {
    const sealed = seal(ring, '0123456789', ORG);
    const secretRotated: SealKeyRing = { keys: [k1], legacy: deriveKey(`${SECRET}!`, 'x') };

    expect(open(secretRotated, sealed, ORG)).toBe('0123456789');
  });

  it('refuses a key id the ring no longer holds, or the same id with other bytes', () => {
    const sealed = seal(ring, '0123456789', ORG);

    expect(() => open({ keys: [newKey('k2')], legacy }, sealed, ORG)).toThrow('k1');
    expect(() => open({ keys: [newKey('k1')], legacy }, sealed, ORG)).toThrow();
  });

  it('says whether a value is under the newest key, which is what re-sealing looks for', () => {
    const rotated: SealKeyRing = { keys: [newKey('k2'), k1], legacy };

    expect(isCurrent(rotated, seal(rotated, '0123', ORG))).toBe(true);
    expect(isCurrent(rotated, seal(ring, '0123', ORG))).toBe(false);
    expect(isCurrent(rotated, seal(derivedOnly, '0123', ORG))).toBe(false);
    expect(isCurrent(derivedOnly, seal(derivedOnly, '0123', ORG))).toBe(true);
  });
});

describe('reading the keys from the environment', () => {
  const base64 = () => randomBytes(32).toString('base64');

  it('reads ids and 32-byte keys, newest first, and none when unset', () => {
    const [first, second] = [base64(), base64()];
    const keys = parseSealKeys(`k2:${first}, k1:${second}`);

    expect(keys.map(({ id }) => id)).toEqual(['k2', 'k1']);
    expect(keys[0]?.key.equals(Buffer.from(first, 'base64'))).toBe(true);
    expect(parseSealKeys(undefined)).toEqual([]);
    expect(parseSealKeys('')).toEqual([]);
  });

  it('refuses a short key, a bad id or the same id twice, so a typo stops the boot', () => {
    expect(() => parseSealKeys(`k1:${randomBytes(16).toString('base64')}`)).toThrow();
    expect(() => parseSealKeys(`K 1:${base64()}`)).toThrow();
    expect(() => parseSealKeys(`k1:${base64()},k1:${base64()}`)).toThrow();
    expect(() => parseSealKeys('k1')).toThrow();
  });
});

describe('a ring for another purpose (decision 954)', () => {
  const keys = `k1:${randomBytes(32).toString('base64')}`;
  const gifts = ringFor(SECRET, keys, 'gift-ledger');
  const accounts = ringFor(SECRET, keys, 'payout-account-number');

  it('opens what it sealed, under the ring’s key id', () => {
    const sealed = seal(gifts, 'Rs 5,001 from the Karkis', ORG);

    expect(sealed.startsWith('v2.k1.')).toBe(true);
    expect(open(gifts, sealed, ORG)).toBe('Rs 5,001 from the Karkis');
  });

  it('never opens a value sealed for another purpose under the same keys', () => {
    expect(() => open(accounts, seal(gifts, 'secret', ORG), ORG)).toThrow();
    expect(() => open(gifts, seal(accounts, 'secret', ORG), ORG)).toThrow();
  });

  it('derives its own key from the secret while the ring is empty', () => {
    const derived = ringFor(SECRET, undefined, 'gift-ledger');
    const sealed = seal(derived, 'secret', ORG);

    expect(sealed.startsWith('v1.')).toBe(true);
    expect(() => open({ keys: [], legacy }, sealed, ORG)).toThrow();
  });
});
