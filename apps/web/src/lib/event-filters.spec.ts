import { describe, expect, it } from 'vitest';

import { filtersHref } from './event-filters';

describe('a listing link', () => {
  it('writes the filters in their own words, starting again at page one', () => {
    const filters = { city: 'pokhara', category: 'GIG' as const, cursor: 'abc' };

    expect(filtersHref(filters, { when: 'today' })).toBe(
      '/events?city=pokhara&category=gigs&when=today',
    );
    expect(filtersHref(filters, { city: undefined, category: undefined })).toBe('/events');
  });
});
