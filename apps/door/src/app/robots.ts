import type { MetadataRoute } from 'next';

/**
 * The door app is for staff standing at a gate, so it stays out of search results altogether.
 *
 * The layout's `robots: { index: false, follow: false }` only reaches a crawler that has already
 * fetched a page. This file is what a crawler reads first, and without it `/robots.txt` was a
 * 404 — which means "crawl everything".
 */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', disallow: '/' } };
}
