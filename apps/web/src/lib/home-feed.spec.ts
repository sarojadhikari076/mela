import type { PublicEventCard } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { allocateHomeFeed, SHELF_MINIMUM, type HomeFeed } from './home-feed';

const card = (id: string, featured = false): PublicEventCard => ({
  id,
  name: `Event ${id}`,
  slug: id,
  summary: '',
  venueName: 'Hall',
  city: 'Kathmandu',
  timezone: 'Asia/Kathmandu',
  coverImageUrl: null,
  organiserName: 'Dhun Live',
  startsAt: '2027-03-20T12:15:00.000Z',
  endsAt: '2027-03-20T16:15:00.000Z',
  category: 'GIG',
  organiserSlug: 'dhun-live',
  place: null,
  fromPrice: null,
  fromPaidPrice: null,
  featured,
  updatedAt: '2026-11-18T00:00:00.000Z',
});

const cards = (...ids: string[]) => ids.map((id) => card(id));
const picks = (...ids: string[]) => ids.map((id) => card(id, true));

const everyId = ({ hero, thisWeek, featured, abroad, comingUp }: HomeFeed) => [
  ...(hero ? [hero.event.id] : []),
  ...[thisWeek, featured, abroad, comingUp].flat().map(({ id }) => id),
];

/** Decision 787: Asha Gurung Live once, not four times. */
describe('the home feed', () => {
  it('shows each event once, however many lists it is in', () => {
    const feed = allocateHomeFeed({
      featured: picks('a', 'b', 'c', 'd'),
      thisWeek: cards('a', 'e', 'f', 'g'),
      abroad: cards('a', 'b', 'h', 'i', 'j'),
      onSale: cards('a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k'),
    });
    const ids = everyId(feed);

    expect(new Set(ids).size).toBe(ids.length);
    expect(feed.hero).toEqual({ event: card('a', true), label: 'featured' });
    expect(feed.thisWeek.map(({ id }) => id)).toEqual(['e', 'f', 'g']);
    expect(feed.featured.map(({ id }) => id)).toEqual(['b', 'c', 'd']);
    expect(feed.abroad.map(({ id }) => id)).toEqual(['h', 'i', 'j']);
    expect(feed.comingUp.map(({ id }) => id)).toEqual(['k']);
  });

  it(`drops a shelf of fewer than ${String(SHELF_MINIMUM)}, leaving its events for the rest`, () => {
    const feed = allocateHomeFeed({
      featured: [],
      thisWeek: cards('a', 'b', 'c'),
      abroad: cards('d', 'e'),
      onSale: cards('a', 'b', 'c', 'd', 'e'),
    });

    // The poster took a, so this week is down to two.
    expect(feed.hero?.event.id).toBe('a');
    expect(feed.thisWeek).toEqual([]);
    expect(feed.abroad).toEqual([]);
    expect(feed.comingUp.map(({ id }) => id)).toEqual(['b', 'c', 'd', 'e']);
  });

  it('calls the poster Next up, and has no Featured shelf, when staff picked nothing', () => {
    // While staff have chosen nothing, the featured list is only the soonest events.
    const feed = allocateHomeFeed({
      featured: cards('z', 'y', 'x', 'w'),
      thisWeek: [],
      abroad: [],
      onSale: cards('z', 'y', 'x', 'w'),
    });

    expect(feed.hero).toEqual({ event: card('z'), label: 'nextUp' });
    expect(feed.featured).toEqual([]);
    expect(feed.comingUp.map(({ id }) => id)).toEqual(['y', 'x', 'w']);
  });

  it('has nothing to show when nothing is on sale', () => {
    const feed = allocateHomeFeed({ featured: [], thisWeek: [], abroad: [], onSale: [] });

    expect(everyId(feed)).toEqual([]);
  });
});
