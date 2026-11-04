import { describe, expect, it } from 'vitest';

import { contentSecurityPolicy, originOf, originsOf } from './content-security-policy.js';

const directive = (policy: string, name: string) =>
  policy
    .split('; ')
    .find((entry) => entry.startsWith(`${name} `))
    ?.split(' ')
    .slice(1);

describe('content security policy', () => {
  const deployed = { connect: ['https://api.ticketpulse.com'], isDevelopment: false };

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

  it('reaches only the API it was given', () => {
    expect(directive(contentSecurityPolicy(deployed), 'connect-src')).toEqual([
      "'self'",
      'https://api.ticketpulse.com',
    ]);
  });

  it('upgrades insecure requests only when everything is served over HTTPS', () => {
    expect(contentSecurityPolicy(deployed)).toContain('upgrade-insecure-requests');
    expect(
      contentSecurityPolicy({ connect: ['http://localhost:4000'], isDevelopment: false }),
    ).not.toContain('upgrade-insecure-requests');
  });

  it('allows what development needs, only in development', () => {
    const policy = contentSecurityPolicy({
      connect: ['http://localhost:4000'],
      isDevelopment: true,
    });

    expect(directive(policy, 'script-src')).toContain("'unsafe-eval'");
    expect(directive(policy, 'connect-src')).toContain('ws:');
  });

  it.each([
    ['https://api.ticketpulse.com/v1/', 'https://api.ticketpulse.com'],
    ['http://localhost:8334/ticketpulse-public', 'http://localhost:8334'],
    ['not a url', null],
    [undefined, null],
  ])('reads the origin of %j as %j', (url, origin) => {
    expect(originOf(url)).toBe(origin);
  });

  it('skips URLs that are missing or broken', () => {
    expect(originsOf('https://api.ticketpulse.com/v1', undefined, 'nope')).toEqual([
      'https://api.ticketpulse.com',
    ]);
  });
});
