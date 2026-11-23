import { isApiPath, vouchedHeaders } from '@mela/ui/edge-proxy';
import { NextResponse, type NextRequest } from 'next/server';
import createMiddleware from 'next-intl/middleware';

import { routing } from './i18n/routing';

/**
 * Serves an address without a language as English, and leaves `/ne` as it is (decision 440).
 * Nothing here reads who is asking, so a cached page stays the same page for everyone.
 */
const withLanguage = createMiddleware(routing);

/**
 * A call to the API, which Next proxies on, is vouched for so the API counts it by the browser's
 * address (decision 589). Every other address is a page.
 */
export default function proxy(request: NextRequest) {
  if (isApiPath(request.nextUrl.pathname)) {
    return NextResponse.next({
      request: { headers: vouchedHeaders(request.headers, process.env.EDGE_PROXY_SECRET, 'web') },
    });
  }

  return withLanguage(request);
}

export const config = {
  // The API that Next proxies on, and every page, but not Next's own files, or anything with a dot,
  // such as robots.txt, the sitemap and the icons, which live outside the language segment. Nor
  // a page's share card: Next names an English one `/en/...`, which the language would redirect,
  // and a link preview should get its picture in one request (decision 587).
  matcher: ['/v1/:path*', '/((?!v1|_next|_vercel|.*opengraph-image|.*twitter-image|.*\\..*).*)'],
};
