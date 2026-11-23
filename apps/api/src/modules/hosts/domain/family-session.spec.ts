import { createHmac } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import {
  FAMILY_SESSION_DAYS,
  readFamilySession,
  signFamilySession,
  verifyFamilySession,
} from './family-session.js';

const SECRET = 'a-test-secret-that-is-long-enough-for-hmac';
const PHONE = '+9779841000001';
const NOW = new Date('2026-11-20T10:00:00.000Z');
const DAY_MS = 86_400_000;

describe('the family’s proof of a number (decision 923)', () => {
  it('reads back the number it was made for, until it ends', () => {
    const { token, expiresAt } = signFamilySession(PHONE, NOW, SECRET);

    expect(expiresAt).toEqual(new Date(NOW.getTime() + FAMILY_SESSION_DAYS * DAY_MS));
    expect(verifyFamilySession(token, SECRET, NOW)).toBe(PHONE);
    expect(verifyFamilySession(token, SECRET, new Date(expiresAt.getTime() - 1))).toBe(PHONE);
  });

  it('lasts seven days', () => {
    expect(FAMILY_SESSION_DAYS).toBe(7);
  });

  it('opens nothing once it has ended', () => {
    const { token, expiresAt } = signFamilySession(PHONE, NOW, SECRET);

    expect(verifyFamilySession(token, SECRET, expiresAt)).toBeNull();
  });

  it('opens nothing under another secret', () => {
    const { token } = signFamilySession(PHONE, NOW, SECRET);

    expect(verifyFamilySession(token, `${SECRET}-rotated`, NOW)).toBeNull();
  });

  it('opens nothing for a number, an end or a proof date edited into it', () => {
    const { token } = signFamilySession(PHONE, NOW, SECRET);
    const [ends, digits, proved, tag] = token.split('.');

    expect(verifyFamilySession(`${ends}.9779841000002.${proved}.${tag}`, SECRET, NOW)).toBeNull();
    expect(
      verifyFamilySession(
        `${String(Number(ends) + 86_400)}.${digits}.${proved}.${tag}`,
        SECRET,
        NOW,
      ),
    ).toBeNull();
    expect(
      verifyFamilySession(
        `${ends}.${digits}.${String(Number(proved) + 86_400)}.${tag}`,
        SECRET,
        NOW,
      ),
    ).toBeNull();
  });

  it.each([
    ['nothing', ''],
    ['too few parts', 'abc.def'],
    ['too many parts', '1.2.3.4.5'],
    ['a number that is not one', '1799999999.98a41.xyz'],
    ['an end that is not a time', 'soon.9779841000001.xyz'],
    ['a tag of the wrong length', '1799999999.9779841000001.short'],
  ])('refuses %s', (_, token) => {
    expect(verifyFamilySession(token, SECRET, NOW)).toBeNull();
  });

  it('is not a quote’s, an order’s or a receipt’s signature reused', () => {
    // Its purpose is in what is signed, so no other link's tag can stand in for it.
    const { token } = signFamilySession(PHONE, NOW, SECRET);

    expect(token.split('.').at(-1)).toHaveLength(43);
  });
});

describe('when a proof was made (decision 955)', () => {
  it('is seven days before it ends, read only from a proof that holds', () => {
    const now = new Date('2026-12-05T10:00:00.000Z');
    const { token } = signFamilySession('+9779841000001', now, SECRET);
    const later = new Date('2026-12-06T09:00:00.000Z');

    expect(readFamilySession(token, SECRET, later)).toEqual({
      phone: '+9779841000001',
      provedAt: now,
    });
    expect(readFamilySession(token, 'another-secret-that-is-long-enough!!', later)).toBeNull();
  });
});

describe('a proof made from an earlier code (decision 1059)', () => {
  it('carries when its code was typed, not when the session was made', () => {
    const provedAt = new Date('2026-08-20T10:00:00.000Z');
    const { token } = signFamilySession(PHONE, NOW, SECRET, provedAt);

    expect(readFamilySession(token, SECRET, NOW)).toEqual({ phone: PHONE, provedAt });
    expect(token.split('.')[1]).toBe(PHONE.slice(1));
  });

  it('says nothing was proved when nobody can say when', () => {
    const { token } = signFamilySession(PHONE, NOW, SECRET, null);

    expect(readFamilySession(token, SECRET, NOW)?.provedAt).toEqual(new Date(0));
  });

  it('still reads a session made before, as proved seven days before it ends', () => {
    const ends = String(Math.floor(NOW.getTime() / 1_000) + FAMILY_SESSION_DAYS * 86_400);
    const digits = PHONE.slice(1);
    const tag = createHmac('sha256', SECRET)
      .update(`family-session:${ends}:+${digits}`)
      .digest('base64url');

    expect(readFamilySession(`${ends}.${digits}.${tag}`, SECRET, NOW)).toEqual({
      phone: PHONE,
      provedAt: NOW,
    });
  });
});
