import { describe, expect, it } from 'vitest';

import { forStorefront, storefrontCookies, withoutSignIn } from './storefront-sessions.js';

describe('withoutSignIn', () => {
  it('keeps the storefront’s own cookies, such as its language', () => {
    expect(withoutSignIn('NEXT_LOCALE=ne; theme=dark')).toBe('NEXT_LOCALE=ne; theme=dark');
  });

  it('drops every Better Auth cookie, secure or not', () => {
    expect(
      withoutSignIn(
        'NEXT_LOCALE=ne; better-auth.session_token=a.b; __Secure-better-auth.session_data=c; better-auth.session_token_multi-x=d',
      ),
    ).toBe('NEXT_LOCALE=ne');
  });

  it('leaves nothing when there was only a session', () => {
    expect(withoutSignIn('__Secure-better-auth.session_token=a.b')).toBeNull();
  });
});

// Decision 1046: what a call the storefront sent on gives Better Auth, and what it gets back.
describe('storefrontCookies', () => {
  const sent =
    'NEXT_LOCALE=ne; better-auth.session_token=dashboard; __Secure-mela-shop.session_token=shop; mela-shop.signed-in=1';

  it("reads the storefront's session under Better Auth's name on the buyer's routes", () => {
    expect(storefrontCookies(sent, '/v1/account/orders')).toBe(
      'NEXT_LOCALE=ne; __Secure-better-auth.session_token=shop',
    );
    expect(storefrontCookies(sent, '/v1/auth/get-session')).toBe(
      'NEXT_LOCALE=ne; __Secure-better-auth.session_token=shop',
    );
  });

  it("reads no session anywhere else, and never another app's", () => {
    expect(storefrontCookies(sent, '/v1/me')).toBe('NEXT_LOCALE=ne');
    expect(storefrontCookies(sent, '/v1/accounting')).toBe('NEXT_LOCALE=ne');
    expect(storefrontCookies('better-auth.session_token=dashboard', '/v1/account')).toBeNull();
  });
});

describe('forStorefront', () => {
  it("renames Better Auth's cookies and sets the hint beside the session", () => {
    expect(
      forStorefront([
        '__Secure-better-auth.session_token=a.b; Max-Age=604800; Path=/; HttpOnly; Secure; SameSite=Lax',
        'better-auth.dont_remember=; Max-Age=0; Path=/',
      ]),
    ).toEqual([
      '__Secure-mela-shop.session_token=a.b; Max-Age=604800; Path=/; HttpOnly; Secure; SameSite=Lax',
      'mela-shop.dont_remember=; Max-Age=0; Path=/',
      'mela-shop.signed-in=1; Path=/; SameSite=Lax; Max-Age=604800; Secure',
    ]);
  });

  it('clears the hint with the session', () => {
    expect(forStorefront(['better-auth.session_token=; Max-Age=0; Path=/']).at(-1)).toBe(
      'mela-shop.signed-in=; Path=/; SameSite=Lax; Max-Age=0',
    );
  });

  it('adds no hint when no session cookie is set', () => {
    expect(forStorefront(['better-auth.two_factor=x; Max-Age=600'])).toEqual([
      'mela-shop.two_factor=x; Max-Age=600',
    ]);
  });
});
