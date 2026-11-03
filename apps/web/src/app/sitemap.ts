import type { MetadataRoute } from 'next';

import { getUpcomingEvents } from '../lib/public-events';
import { siteUrl } from '../lib/site';

/** Only what's on sale. A sitemap with past events tells crawlers to keep visiting them. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  // The build has no API to ask, and an empty sitemap is better than a failed one.
  const events = await getUpcomingEvents().catch(() => []);

  return [
    { url: base, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/organisers`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${base}/pricing`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${base}/organisers/check-in`, changeFrequency: 'monthly', priority: 0.7 },
    ...events.map(({ slug }) => ({
      url: `${base}/e/${slug}`,
      changeFrequency: 'daily' as const,
      priority: 0.8,
    })),
  ];
}
