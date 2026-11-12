import { describe, expect, it } from 'vitest';

import {
  dateWindow,
  filtersHref,
  priceBands,
  readFilters,
  startOfDay,
  toApiQuery,
} from './event-filters';

const KATHMANDU = 'Asia/Kathmandu';
// A Wednesday, at 10pm in Kathmandu (UTC+5:45).
const NOW = new Date('2027-03-17T16:15:00.000Z');

describe('the listing filters in the address', () => {
  it('keeps what it knows and drops what it does not', () => {
    expect(
      readFilters({
        q: '  dhun ',
        city: 'pokhara',
        category: 'gigs',
        when: 'weekend',
        price: 'under-2500-NPR',
        sort: 'price',
      }),
    ).toEqual({
      q: 'dhun',
      city: 'pokhara',
      category: 'GIG',
      when: 'weekend',
      price: 'under-2500-NPR',
    });
    expect(
      readFilters({ city: 'Pokhara!', category: 'GIG', when: 'someday', price: 'cheap' }),
    ).toEqual({});
  });

  it('writes a link in its own words, starting again at page one', () => {
    const filters = { city: 'pokhara', category: 'GIG' as const, cursor: 'abc' };

    expect(filtersHref(filters, { when: 'today' })).toBe(
      '/events?city=pokhara&category=gigs&when=today',
    );
    expect(filtersHref(filters, { city: undefined, category: undefined })).toBe('/events');
  });
});

describe('date windows', () => {
  it('starts a day at midnight where the events are', () => {
    expect(startOfDay(NOW, KATHMANDU).toISOString()).toBe('2027-03-16T18:15:00.000Z');
  });

  it.each([
    ['today', '2027-03-16T18:15:00.000Z', '2027-03-17T18:15:00.000Z'],
    ['tomorrow', '2027-03-17T18:15:00.000Z', '2027-03-18T18:15:00.000Z'],
    // Saturday and Sunday.
    ['weekend', '2027-03-19T18:15:00.000Z', '2027-03-21T18:15:00.000Z'],
    ['week', '2027-03-16T18:15:00.000Z', '2027-03-23T18:15:00.000Z'],
    // To midnight on 1 April.
    ['month', '2027-03-16T18:15:00.000Z', '2027-03-31T18:15:00.000Z'],
  ] as const)('%s', (preset, from, to) => {
    const window = dateWindow(preset, NOW, KATHMANDU);

    expect([window.from.toISOString(), window.to.toISOString()]).toEqual([from, to]);
  });

  it('counts today in the weekend when it is one', () => {
    const sunday = new Date('2027-03-21T06:00:00.000Z');

    expect(dateWindow('weekend', sunday, KATHMANDU).from.toISOString()).toBe(
      '2027-03-20T18:15:00.000Z',
    );
  });
});

describe('the API query', () => {
  const context = { now: NOW, timeZone: KATHMANDU };

  it('asks for a top price in minor units of the band’s own currency', () => {
    expect(toApiQuery({ price: 'under-2500-NPR', city: 'pokhara' }, context)).toEqual({
      city: 'pokhara',
      maxPrice: 250_000,
      currency: 'NPR',
    });
    expect(toApiQuery({ price: 'free' }, context)).toEqual({ price: 'FREE' });
  });

  it('offers bands for each currency shown, once each', () => {
    expect(priceBands(['NPR', 'NPR', 'XXX']).map(({ value }) => value)).toEqual([
      'under-1000-NPR',
      'under-2500-NPR',
      'under-5000-NPR',
    ]);
  });
});
