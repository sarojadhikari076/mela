import { createHmac } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { verifiedSessionToken } from './session-cookie.js';

/**
 * Words, not a random-looking string. Both of these are fixtures and neither is a secret, but
 * the commit hook's secret scanner judges by entropy, and a plausible-looking token failed it.
 * Nothing here depends on the shape: the signature is computed over whatever the token is.
 */
const SECRET = 'a-test-secret-of-at-least-32-characters';
const TOKEN = 'a-session-token-as-better-auth-makes-one';

/** Exactly what better-call's `signCookieValue` produces, which is what Better Auth sets. */
const signed = (token: string, secret = SECRET) =>
  encodeURIComponent(`${token}.${createHmac('sha256', secret).update(token).digest('base64')}`);

describe('verifiedSessionToken', () => {
  it('returns the token when the signature is ours', () => {
    expect(verifiedSessionToken(`better-auth.session_token=${signed(TOKEN)}`, SECRET)).toBe(TOKEN);
  });

  it('reads the cookie from among others, in any position', () => {
    const cookie = `theme=dark; better-auth.session_token=${signed(TOKEN)}; locale=en-GB`;

    expect(verifiedSessionToken(cookie, SECRET)).toBe(TOKEN);
  });

  it('reads the __Secure- prefixed name a deployment over HTTPS gets', () => {
    expect(
      verifiedSessionToken(`__Secure-better-auth.session_token=${signed(TOKEN)}`, SECRET),
    ).toBe(TOKEN);
  });

  // The bypass this function exists to close: an invented value must buy nothing.
  it('refuses a token with no signature at all', () => {
    expect(verifiedSessionToken(`better-auth.session_token=${TOKEN}`, SECRET)).toBeNull();
  });

  it('refuses a signature made with another secret', () => {
    const forged = signed(TOKEN, 'a-different-secret-of-at-least-32-chars');

    expect(verifiedSessionToken(`better-auth.session_token=${forged}`, SECRET)).toBeNull();
  });

  it('refuses a signature that is the right shape but wrong', () => {
    const real = signed(TOKEN);
    const tampered = real.slice(0, -4) + encodeURIComponent('AAAA');

    expect(verifiedSessionToken(`better-auth.session_token=${tampered}`, SECRET)).toBeNull();
  });

  it('refuses a valid signature over a different token', () => {
    const value = `${TOKEN}.${createHmac('sha256', SECRET).update('another-token').digest('base64')}`;

    expect(
      verifiedSessionToken(`better-auth.session_token=${encodeURIComponent(value)}`, SECRET),
    ).toBeNull();
  });

  it.each([
    ['no cookie header', undefined],
    ['an empty header', ''],
    ['another cookie only', 'theme=dark'],
    ['an empty value', 'better-auth.session_token='],
    ['a dot and nothing after it', 'better-auth.session_token=abc.'],
    ['a dot and nothing before it', 'better-auth.session_token=.abc'],
    ['a malformed escape', 'better-auth.session_token=%E0%A4%A'],
  ])('returns null for %s', (_, header) => {
    expect(verifiedSessionToken(header, SECRET)).toBeNull();
  });
});
