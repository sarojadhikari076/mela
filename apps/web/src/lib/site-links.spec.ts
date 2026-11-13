import { describe, expect, it } from 'vitest';

import { isOrganiserPath } from './site-links';

describe('the organiser pages, as the header knows them', () => {
  it.each([
    '/organisers',
    '/organisers/payments',
    '/organisers/box-office',
    '/organisers/check-in',
    '/pricing',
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
});
