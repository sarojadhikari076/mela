import { describe, expect, it } from 'vitest';

import { walletDomain } from './wallet-domain.js';

describe('walletDomain', () => {
  it("is the storefront's host", () => {
    expect(walletDomain('https://tickets.example.com/')).toBe('tickets.example.com');
  });

  it('prefers the configured domain', () => {
    expect(walletDomain('http://localhost:3000', 'Shop.Example.com')).toBe('shop.example.com');
  });

  it.each([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://web.localhost',
    'https://ticketpulse.test',
  ])('is null for %s, which Stripe could never reach', (url) => {
    expect(walletDomain(url)).toBeNull();
  });
});
