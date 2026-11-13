import createMiddleware from 'next-intl/middleware';

import { routing } from './i18n/routing';

/**
 * Serves an address without a language as English, and leaves `/ne` as it is (decision 440).
 * Nothing here reads who is asking, so a cached page stays the same page for everyone.
 */
export default createMiddleware(routing);

export const config = {
  // Every page, but not the API that Next proxies on, Next's own files, or anything with a dot,
  // such as robots.txt, the sitemap and the icons, which live outside the language segment. Nor
  // a page's share card: Next names an English one `/en/...`, which the language would redirect,
  // and a link preview should get its picture in one request (decision 587).
  matcher: '/((?!v1|_next|_vercel|.*opengraph-image|.*twitter-image|.*\\..*).*)',
};
