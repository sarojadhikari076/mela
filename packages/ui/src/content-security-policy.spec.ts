import { describe, expect, it } from 'vitest';

import {
  contentSecurityPolicy,
  isHttps,
  originOf,
  originsOf,
  securityHeaders,
} from './content-security-policy.js';

const directive = (policy: string, name: string) =>
  policy
    .split('; ')
    .find((entry) => entry.startsWith(`${name} `))
    ?.split(' ')
    .slice(1);

describe('content security policy', () => {
  const deployed = { isSecure: true, isDevelopment: false };

  it('lets only scripts with the nonce run, and what they load', () => {
    const policy = contentSecurityPolicy({ ...deployed, nonce: 'abc123' });

    expect(directive(policy, 'script-src')).toEqual([
      "'self'",
      "'nonce-abc123'",
      "'strict-dynamic'",
    ]);
    expect(policy).not.toContain("'unsafe-eval'");
  });

  it('falls back to inline scripts for cached pages, and nothing else loosens', () => {
    const policy = contentSecurityPolicy({ ...deployed, scripts: ['https://js.stripe.com'] });

    expect(directive(policy, 'script-src')).toEqual([
      "'self'",
      "'unsafe-inline'",
      'https://js.stripe.com',
    ]);
    expect(directive(policy, 'frame-ancestors')).toEqual(["'none'"]);
    expect(directive(policy, 'object-src')).toEqual(["'none'"]);
    expect(directive(policy, 'frame-src')).toEqual(["'none'"]);
  });

  it('reaches only its own origin unless told of another', () => {
    expect(directive(contentSecurityPolicy(deployed), 'connect-src')).toEqual(["'self'"]);
    expect(
      directive(
        contentSecurityPolicy({ ...deployed, connect: ['https://api.stripe.com'] }),
        'connect-src',
      ),
    ).toEqual(["'self'", 'https://api.stripe.com']);
  });

  it('posts forms only to itself unless told of a payment page', () => {
    expect(directive(contentSecurityPolicy(deployed), 'form-action')).toEqual(["'self'"]);
    expect(
      directive(
        contentSecurityPolicy({ ...deployed, forms: ['https://epay.esewa.com.np'] }),
        'form-action',
      ),
    ).toEqual(["'self'", 'https://epay.esewa.com.np']);
  });

  it('upgrades insecure requests only when the app itself is served over HTTPS', () => {
    expect(contentSecurityPolicy(deployed)).toContain('upgrade-insecure-requests');
    expect(contentSecurityPolicy({ ...deployed, isSecure: false })).not.toContain(
      'upgrade-insecure-requests',
    );
    expect(isHttps('https://app.mela.com')).toBe(true);
    expect(isHttps('http://localhost:3001')).toBe(false);
    expect(isHttps(undefined)).toBe(false);
  });

  it('allows what development needs, only in development', () => {
    const policy = contentSecurityPolicy({ isSecure: false, isDevelopment: true });

    expect(directive(policy, 'script-src')).toContain("'unsafe-eval'");
    expect(directive(policy, 'connect-src')).toContain('ws:');
  });

  it.each([
    ['https://api.mela.com/v1/', 'https://api.mela.com'],
    ['http://localhost:8334/mela-public', 'http://localhost:8334'],
    ['not a url', null],
    [undefined, null],
  ])('reads the origin of %j as %j', (url, origin) => {
    expect(originOf(url)).toBe(origin);
  });

  it('sends the other headers with or without a policy, and no device access by default', () => {
    const keys = (headers: { key: string }[]) => headers.map(({ key }) => key);

    expect(keys(securityHeaders('default-src x'))).toEqual([
      'Content-Security-Policy',
      'X-Content-Type-Options',
      'Referrer-Policy',
      'Permissions-Policy',
    ]);
    expect(keys(securityHeaders(null))).not.toContain('Content-Security-Policy');
    expect(securityHeaders(null).at(-1)?.value).toBe('camera=(), microphone=(), geolocation=()');
  });

  it('skips URLs that are missing or broken', () => {
    expect(originsOf('https://api.mela.com/v1', undefined, 'nope')).toEqual([
      'https://api.mela.com',
    ]);
  });
});
