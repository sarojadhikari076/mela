import type { Language } from '@mela/contracts';
import { connection } from 'next/server';
import { cache } from 'react';

import { tryEvents } from './discovery';
import { dateWindow, listingZone } from './event-filters';
import { allocateHomeFeed, type HomeFeed } from './home-feed';

/** Enough of each list that a shelf still fills once the events above it are taken out. */
const LIST_SIZE = 13;
const ON_SALE_SIZE = 30;

/**
 * The home page's events, read once per request however many parts of the page ask: four cached
 * listings in parallel, then shared out so none repeats (decision 787). Null when the API couldn't
 * say what's on sale, which the page says rather than showing nothing (PERF-1).
 */
export const getHomeFeed = cache(async (language: Language): Promise<HomeFeed | null> => {
  // "This week" is read from the clock, so the feed is made for each request.
  await connection();

  const { from, to } = dateWindow('week', new Date(), listingZone(language));
  const [featured, thisWeek, abroad, onSale] = await Promise.all([
    tryEvents({ featured: 'true', limit: LIST_SIZE }),
    tryEvents({ from: from.toISOString(), to: to.toISOString(), limit: LIST_SIZE }),
    tryEvents({ abroad: 'true', limit: LIST_SIZE }),
    tryEvents({ limit: ON_SALE_SIZE }),
  ]);

  if (onSale === null) {
    return null;
  }

  return allocateHomeFeed({
    featured: featured?.items ?? [],
    thisWeek: thisWeek?.items ?? [],
    abroad: abroad?.items ?? [],
    onSale: onSale.items,
  });
});
