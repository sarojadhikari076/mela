import { describe, expect, it } from 'vitest';

import { withoutSignIn } from './storefront-sessions.js';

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
