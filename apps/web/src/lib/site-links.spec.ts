import { describe, expect, it } from 'vitest';

import { isOrganiserPath, isVenuePath } from './site-links';

describe('the organiser pages, as the header knows them', () => {
  it.each([
    '/organisers',
    '/organisers/payments',
    '/organisers/box-office',
    '/organisers/check-in',
    '/pricing',
    '/palaces',
    '/vendors',
  ])('counts %s', (path) => {
    expect(isOrganiserPath(path)).toBe(true);
  });

  it.each([
    '/',
    '/events',
    '/e/dhun-nights-kathmandu-2027',
    '/find-tickets',
    '/organisersx',
    '/o/dhun-live',
  ])('leaves out %s, a buyer’s page', (path) => {
    expect(isOrganiserPath(path)).toBe(false);
  });

  it('sends palaces and vendors to a conversation, not to sign-up', () => {
    expect(isVenuePath('/palaces')).toBe(true);
    expect(isVenuePath('/vendors')).toBe(true);
    expect(isVenuePath('/organisers')).toBe(false);
  });
});
