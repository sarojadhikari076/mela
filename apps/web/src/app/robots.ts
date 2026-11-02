import type { MetadataRoute } from 'next';

import { siteUrl } from '../lib/site';

/** Checkouts and tickets belong to one buyer, so they're never crawled. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/orders/', '/e/*/checkout/'] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
