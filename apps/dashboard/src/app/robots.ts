import type { MetadataRoute } from 'next';

/** Nothing here is public, so it stays out of search results altogether. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', disallow: '/' } };
}
