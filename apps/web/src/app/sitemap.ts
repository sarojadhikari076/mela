import type { MetadataRoute } from 'next';
import { connection } from 'next/server';

import { getUpcomingEvents } from '../lib/public-events';
import { siteUrl } from '../lib/site';

/** Only what's on sale. A sitemap with past events tells crawlers to keep visiting them. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Made on request, from the minute-long cache of events. Built ahead, it was fixed at whatever the
  // build saw, which with no API was no events at all, for good.
  await connection();

  const base = siteUrl();
  // An empty sitemap is better than a failed one if the API is briefly away.
  const events = await getUpcomingEvents().catch(() => []);

  return [
    { url: base, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/organisers`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${base}/pricing`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${base}/organisers/check-in`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/terms`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/organiser-terms`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/cookies`, changeFrequency: 'yearly', priority: 0.3 },
    ...events.map(({ slug }) => ({
      url: `${base}/e/${slug}`,
      changeFrequency: 'daily' as const,
      priority: 0.8,
    })),
  ];
}
