import { describe, expect, it } from '@jest/globals';
import type { PublicCity } from '@mela/contracts';

import type { AccountOrder } from '../../shared/account-orders';

import { listingParams, listingQuery, readListing } from './listing';
import { defaultPlace, featuredIn, placeQuery, placeTimeZone } from './place';
import { soonOrder } from './soon-order';

const city = (slug: string, timezone: string, upcomingCount: number): PublicCity => ({
  slug,
  name: slug,
  nameNe: slug,
  countryCode: 'NP',
  timezone,
  upcomingCount,
});

describe('where Discover starts', () => {
  const cities = [
    city('pokhara', 'Asia/Kathmandu', 3),
    city('kathmandu', 'Asia/Kathmandu', 12),
    city('london', 'Europe/London', 4),
    city('lalitpur', 'Asia/Kathmandu', 0),
  ];

  it('is the busiest listed city in the phone’s own zone', () => {
    expect(defaultPlace(cities, 'Asia/Kathmandu')).toMatchObject({
      kind: 'city',
      slug: 'kathmandu',
    });
    expect(defaultPlace(cities, 'Europe/London')).toMatchObject({ kind: 'city', slug: 'london' });
  });

  it('is everywhere when no listed city shares the zone', () => {
    expect(defaultPlace(cities, 'Australia/Sydney')).toEqual({ kind: 'everywhere' });
  });

  it('asks the listing for its city, for everything abroad, or for everything', () => {
    expect(
      placeQuery({ kind: 'city', slug: 'pokhara', name: '', nameNe: '', timezone: '' }),
    ).toEqual({
      city: 'pokhara',
    });
    expect(placeQuery({ kind: 'abroad' })).toEqual({ abroad: 'true' });
    expect(placeQuery({ kind: 'everywhere' })).toEqual({});
  });

  it('starts its days in the city’s zone, else the phone’s', () => {
    expect(placeTimeZone({ kind: 'everywhere' }, 'Europe/London')).toBe('Europe/London');
    expect(
      placeTimeZone(
        { kind: 'city', slug: 'pokhara', name: '', nameNe: '', timezone: 'Asia/Kathmandu' },
        'UTC',
      ),
    ).toBe('Asia/Kathmandu');
  });
});

describe('staff’s featured shelf in a place', () => {
  const card = (slug: string | null) => ({
    id: slug ?? 'none',
    place: slug === null ? null : { slug },
  });
  const shelf = [card('kathmandu'), card('sydney'), card(null)];

  it('keeps a city’s own, all of it everywhere, and none abroad, where cards name no country', () => {
    expect(
      featuredIn(
        { kind: 'city', slug: 'kathmandu', name: '', nameNe: '', timezone: '' },
        shelf,
      ).map(({ id }) => id),
    ).toEqual(['kathmandu']);
    expect(featuredIn({ kind: 'everywhere' }, shelf)).toHaveLength(3);
    expect(featuredIn({ kind: 'abroad' }, shelf)).toEqual([]);
  });
});

describe('a listing as a link', () => {
  it('writes the storefront’s own words, with the place it was asked from', () => {
    expect(
      listingParams(
        { when: 'weekend' },
        { kind: 'city', slug: 'pokhara', name: '', nameNe: '', timezone: '' },
      ),
    ).toEqual({ city: 'pokhara', when: 'weekend' });
    expect(listingParams({ price: 'free' }, { kind: 'abroad' })).toEqual({
      price: 'free',
      abroad: 'true',
    });
  });

  it('reads a storefront link back into the API’s question, its days in the place’s zone', () => {
    const listing = readListing({
      when: 'today',
      category: 'gigs',
      abroad: 'true',
      cursor: 'stale',
    });
    // 10pm on a Wednesday in Kathmandu.
    const query = listingQuery(listing, {
      now: new Date('2027-03-17T16:15:00.000Z'),
      timeZone: 'Asia/Kathmandu',
    });

    expect(query).toEqual({
      category: 'GIG',
      from: '2027-03-16T18:15:00.000Z',
      to: '2027-03-17T18:15:00.000Z',
      abroad: 'true',
    });
  });
});

describe('the buyer’s own event, at the top of Discover', () => {
  const NOW = new Date('2027-03-20T08:00:00.000Z').getTime();
  const order = (
    code: string,
    startsAt: string | null,
    status: AccountOrder['status'] = 'PAID',
  ): AccountOrder => ({
    code,
    status,
    eventName: code,
    startsAt,
    timezone: 'Asia/Kathmandu',
    venueName: '',
    city: '',
    token: code,
  });

  it('is the soonest paid order starting within a day, or started within six hours', () => {
    expect(
      soonOrder(
        [
          order('tomorrow-night', '2027-03-21T13:00:00.000Z'),
          order('tonight', '2027-03-20T13:00:00.000Z'),
          order('refunded', '2027-03-20T09:00:00.000Z', 'REFUNDED'),
          order('this-morning', '2027-03-20T03:00:00.000Z'),
        ],
        NOW,
      )?.code,
    ).toBe('this-morning');
  });

  it('is nothing when nothing is that close', () => {
    expect(
      soonOrder([order('next-week', '2027-03-27T13:00:00.000Z'), order('no-date', null)], NOW),
    ).toBeNull();
  });
});
