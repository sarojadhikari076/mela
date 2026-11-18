import type { PublicEventCard } from '@mela/contracts';

/** A shelf of fewer than this leaves most of a row empty, so it is left out (decision 787). */
export const SHELF_MINIMUM = 3;
const SHELF_SIZE = 6;
const COMING_UP_SIZE = 8;

export type HomeLists = {
  featured: readonly PublicEventCard[];
  thisWeek: readonly PublicEventCard[];
  abroad: readonly PublicEventCard[];
  onSale: readonly PublicEventCard[];
};

export type HomeFeed = {
  /** The poster, labelled for where it came from: staff's pick, or simply the soonest. */
  hero: { event: PublicEventCard; label: 'featured' | 'nextUp' } | null;
  thisWeek: PublicEventCard[];
  featured: PublicEventCard[];
  abroad: PublicEventCard[];
  /** Everything else on sale. */
  comingUp: PublicEventCard[];
};

/**
 * One home page with no repeats, by construction (decision 787): each event appears once, in the
 * first place it fits, and a shelf too short to fill a row is dropped, its events left for the
 * shelves below. Coming up takes what's left, however few, so nothing on sale goes unseen. Only
 * staff's own picks are called Featured: the API's stand-in while there are none is merely soon.
 */
export function allocateHomeFeed(lists: HomeLists): HomeFeed {
  const used = new Set<string>();
  const picks = lists.featured.filter(({ featured }) => featured);
  const lead = picks[0] ?? lists.onSale[0];
  const hero = lead
    ? { event: lead, label: lead.featured ? ('featured' as const) : ('nextUp' as const) }
    : null;

  if (lead) {
    used.add(lead.id);
  }

  const take = (list: readonly PublicEventCard[], size: number, minimum: number) => {
    const fresh = list.filter(({ id }) => !used.has(id)).slice(0, size);

    if (fresh.length < minimum) {
      return [];
    }

    for (const { id } of fresh) {
      used.add(id);
    }

    return fresh;
  };

  return {
    hero,
    thisWeek: take(lists.thisWeek, SHELF_SIZE, SHELF_MINIMUM),
    featured: take(picks, SHELF_SIZE, SHELF_MINIMUM),
    abroad: take(lists.abroad, SHELF_SIZE, SHELF_MINIMUM),
    comingUp: take(lists.onSale, COMING_UP_SIZE, 1),
  };
}
