import type { PublicEventCard } from '@mela/contracts';
import type { MetadataRoute } from 'next';
import { connection } from 'next/server';

import { isDemoMode } from '../lib/demo-mode';
import { getCities, getEvents, getSitemapPages } from '../lib/discovery';
import { siteUrl } from '../lib/site';

type Entry = MetadataRoute.Sitemap[number];

/** A sitemap may hold 50,000 addresses; this many pages of events is well inside it. */
const MAX_EVENT_PAGES = 100;
const EVENT_PAGE_SIZE = 48;

/**
 * One page in both languages: English at its address, Nepali under `/ne` (decision 440). Each
 * language is its own entry naming both, as Google asks of a site in more than one language.
 */
function entries(path: string, fields: Omit<Entry, 'url'>): Entry[] {
  const base = siteUrl();
  const rest = path === '/' ? '' : path;
  const languages = { en: `${base}${rest}`, ne: `${base}/ne${rest}` };

  return Object.values(languages).map((url) => ({ url, alternates: { languages }, ...fields }));
}

/** Every listed event still to come, page by page, so a crawler finds them all. */
async function allListedEvents(): Promise<PublicEventCard[]> {
  const events: PublicEventCard[] = [];
  let cursor: string | undefined;

  for (let page = 0; page < MAX_EVENT_PAGES; page += 1) {
    const { items, nextCursor } = await getEvents({ limit: EVENT_PAGE_SIZE, cursor });

    events.push(...items);

    if (!nextCursor) {
      break;
    }

    cursor = nextCursor;
  }

  return events;
}

/**
 * What a search engine should visit, in English and Nepali (decision 530): the fixed pages, every
 * listed event still to come with when it last changed, and the city, organiser, artist and venue
 * pages that have something on. Only what's listed and coming up: a sitemap with past events tells crawlers to keep
 * visiting them.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Made on request, from the minute-long cache of events. Built ahead, it would be fixed at
  // whatever the build saw, which with no API is no events at all.
  await connection();

  // A demo's events are invented, so it offers a crawler nothing (decision 781).
  if (isDemoMode()) {
    return [];
  }

  // An empty list is better than a failed sitemap if the API is briefly away.
  const [events, cities, { artists, venues }] = await Promise.all([
    allListedEvents().catch(() => []),
    getCities().catch(() => []),
    getSitemapPages().catch(() => ({ artists: [], venues: [] })),
  ]);
  const organizers = [...new Set(events.map(({ organiserSlug }) => organiserSlug))];

  return [
    ...entries('/', { changeFrequency: 'daily', priority: 1 }),
    ...entries('/events', { changeFrequency: 'daily', priority: 0.9 }),
    ...entries('/organisers', { changeFrequency: 'monthly', priority: 0.9 }),
    ...entries('/pricing', { changeFrequency: 'monthly', priority: 0.9 }),
    ...entries('/organisers/payments', { changeFrequency: 'monthly', priority: 0.8 }),
    ...entries('/organisers/box-office', { changeFrequency: 'monthly', priority: 0.8 }),
    ...entries('/organisers/check-in', { changeFrequency: 'monthly', priority: 0.7 }),
    ...entries('/palaces', { changeFrequency: 'monthly', priority: 0.9 }),
    ...entries('/vendors', { changeFrequency: 'monthly', priority: 0.8 }),
    ...entries('/terms', { changeFrequency: 'yearly', priority: 0.3 }),
    ...entries('/organiser-terms', { changeFrequency: 'yearly', priority: 0.3 }),
    ...entries('/privacy', { changeFrequency: 'yearly', priority: 0.3 }),
    ...entries('/cookies', { changeFrequency: 'yearly', priority: 0.3 }),
    ...events.flatMap(({ slug, updatedAt }) =>
      entries(`/e/${slug}`, { lastModified: updatedAt, changeFrequency: 'daily', priority: 0.8 }),
    ),
    ...cities
      .filter(({ upcomingCount }) => upcomingCount > 0)
      .flatMap(({ slug }) =>
        entries(`/cities/${slug}`, { changeFrequency: 'daily', priority: 0.7 }),
      ),
    ...organizers.flatMap((slug) =>
      entries(`/o/${slug}`, { changeFrequency: 'weekly', priority: 0.6 }),
    ),
    ...artists.flatMap(({ slug, updatedAt }) =>
      entries(`/artists/${slug}`, {
        lastModified: updatedAt,
        changeFrequency: 'weekly',
        priority: 0.6,
      }),
    ),
    ...venues.flatMap(({ slug, updatedAt }) =>
      entries(`/venues/${slug}`, {
        lastModified: updatedAt,
        changeFrequency: 'weekly',
        priority: 0.6,
      }),
    ),
  ];
}
