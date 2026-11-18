import type { MetadataRoute } from 'next';

import { isDemoMode } from '../lib/demo-mode';
import { siteUrl } from '../lib/site';

/**
 * Checkouts and tickets belong to one buyer, so they're never crawled. A demo deployment is never
 * crawled at all (decision 781).
 */
export default function robots(): MetadataRoute.Robots {
  if (isDemoMode()) {
    return { rules: { userAgent: '*', disallow: '/' } };
  }

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/orders/', '/issues/', '/e/*/checkout/', '/e/*/help'],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
