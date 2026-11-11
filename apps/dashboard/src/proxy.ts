import { contentSecurityPolicy, originsOf } from '@mela/ui/content-security-policy';
import { NextResponse, type NextRequest } from 'next/server';

import { RETURN_PATH_HEADER } from './lib/server/return-path';

/**
 * Every dashboard page renders per request behind sign-in, so each gets its own nonce, and only
 * scripts carrying it run. Next.js adds it to its own scripts, and the root layout passes it to
 * the theme script. Doc 14, decision 280.
 */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const policy = contentSecurityPolicy({
    nonce,
    // Image uploads go straight to storage, the one origin the browser reaches besides this one.
    connect: originsOf(process.env.STORAGE_ENDPOINT),
    images: originsOf(process.env.STORAGE_PUBLIC_URL),
    isSecure: request.nextUrl.protocol === 'https:',
    isDevelopment: process.env.NODE_ENV === 'development',
  });
  const headers = new Headers(request.headers);

  headers.set('x-nonce', nonce);
  // Lets a signed-out visitor come back to the page they asked for, after signing in.
  headers.set(RETURN_PATH_HEADER, `${request.nextUrl.pathname}${request.nextUrl.search}`);
  headers.set('Content-Security-Policy', policy);

  const response = NextResponse.next({ request: { headers } });

  // The rest of the security headers come from `next.config.ts`, on every response.
  response.headers.set('Content-Security-Policy', policy);

  return response;
}

export const config = {
  // Static files carry no scripts of their own, and prefetches don't need a policy.
  matcher: [
    {
      source: '/((?!v1/|_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|jpg|webp|ico)$).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
