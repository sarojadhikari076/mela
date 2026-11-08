import { existsSync } from 'node:fs';
import path from 'node:path';
import { loadEnvFile } from 'node:process';

import {
  contentSecurityPolicy,
  originsOf,
  securityHeaders,
} from '@mela/ui/content-security-policy';
import type { NextConfig } from 'next';

// Local settings live in one file at the repository root. Hosts set real environment variables.
const rootEnvFile = path.resolve(process.cwd(), '../../.env');

if (existsSync(rootEnvFile)) {
  loadEnvFile(rootEnvFile);
}

// No nonce, because the service worker serves a cached shell when there's no signal.
const policy = contentSecurityPolicy({
  connect: originsOf(process.env.API_URL),
  isDevelopment: process.env.NODE_ENV === 'development',
});

const apiUrl = process.env.API_URL ?? '';

/**
 * The browser never calls the API's origin. It calls this app's, and Next proxies `/v1` on, which
 * keeps the session cookie **first-party** — the only arrangement that works in every browser.
 * Safari and Firefox block third-party cookies outright, and on hosts like Vercel and Railway the
 * app and the API are not even relatives, so a `SameSite=Lax` cookie is stored and never sent
 * back. Doc 20, and the sign-in loop it describes.
 */
const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: { NEXT_PUBLIC_API_URL: '' },
  rewrites: () =>
    Promise.resolve(apiUrl ? [{ source: '/v1/:path*', destination: `${apiUrl}/v1/:path*` }] : []),
  typedRoutes: true,
  headers() {
    return Promise.resolve([
      {
        source: '/(.*)',
        headers: [
          ...securityHeaders(policy, { referrerPolicy: 'no-referrer' }),
          // The camera is the point of this app, and nothing else is needed.
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
        ],
      },
      {
        // A stale worker would keep an old app running at the gate, so it's never cached.
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ]);
  },
};

export default nextConfig;
