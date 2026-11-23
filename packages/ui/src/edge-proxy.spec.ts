import { PROXIED_BY_HEADER } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { EDGE_SECRET_HEADER, isApiPath, vouchedHeaders } from './edge-proxy.js';

describe('vouching for a proxied API call', () => {
  it('sets the secret, over anything the browser sent under its name', () => {
    const headers = vouchedHeaders(
      new Headers({ [EDGE_SECRET_HEADER]: 'guess', cookie: 'a=b' }),
      'the-secret',
      'web',
    );

    expect(headers.get(EDGE_SECRET_HEADER)).toBe('the-secret');
    expect(headers.get('cookie')).toBe('a=b');
  });

  it("sends nothing where there is no secret, and still drops the browser's", () => {
    expect(
      vouchedHeaders(new Headers({ [EDGE_SECRET_HEADER]: 'guess' }), undefined, 'web').has(
        EDGE_SECRET_HEADER,
      ),
    ).toBe(false);
  });

  // Decision 1046: the storefront's session is read only on a call the storefront sent on.
  it('names the app that sent the call on, over whatever the browser claimed', () => {
    const headers = vouchedHeaders(
      new Headers({ [PROXIED_BY_HEADER]: 'web' }),
      undefined,
      'dashboard',
    );

    expect(headers.get(PROXIED_BY_HEADER)).toBe('dashboard');
  });

  it("knows the API's paths from a page that starts the same way", () => {
    expect(isApiPath('/v1/checkouts')).toBe(true);
    expect(isApiPath('/v1')).toBe(false);
    expect(isApiPath('/v10/anything')).toBe(false);
  });
});
