import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { loadEnvFile } from 'node:process';

import { contentSecurityPolicy, isHttps, securityHeaders } from '@mela/ui/content-security-policy';
import type { NextConfig } from 'next';

// Local settings live in one file at the repository root. Hosts set real environment variables.
const rootEnvFile = path.resolve(process.cwd(), '../../.env');

if (existsSync(rootEnvFile)) {
  loadEnvFile(rootEnvFile);
}

// No nonce, because the service worker serves a cached shell when there's no signal.
const policy = contentSecurityPolicy({
  // Its own address. Every request the app makes is to it, so without one nothing is lost.
  isSecure: isHttps(process.env.DOOR_URL),
  isDevelopment: process.env.NODE_ENV === 'development',
});

const apiUrl = process.env.API_URL ?? '';

/**
 * A name for this build, baked into the page, so the service worker keeps one cache per build and
 * deletes every other (`public/sw.js`).
 */
const buildName = process.env.VERCEL_GIT_COMMIT_SHA ?? randomUUID();

/**
 * The browser never calls the API's origin. It calls this app's, and Next proxies `/v1` on, which
 * keeps the session cookie **first-party** — the only arrangement that works in every browser.
 * Safari and Firefox block third-party cookies outright, and on hosts like Vercel and Railway the
 * app and the API are not even relatives, so a `SameSite=Lax` cookie is stored and never sent
 * back. Doc 20, and the sign-in loop it describes.
 */
const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: {
    NEXT_PUBLIC_API_URL: '',
    NEXT_PUBLIC_BUILD_NAME: buildName,
    // For the links that leave the app, such as setting a password (decision 793).
    NEXT_PUBLIC_DASHBOARD_URL: process.env.DASHBOARD_URL ?? 'http://localhost:3001',
  },
  rewrites: () =>
    Promise.resolve(apiUrl ? [{ source: '/v1/:path*', destination: `${apiUrl}/v1/:path*` }] : []),
  typedRoutes: true,
  headers() {
    return Promise.resolve([
      {
        source: '/(.*)',
        // The camera is the point of this app, and nothing else is needed.
        headers: securityHeaders(policy, {
          referrerPolicy: 'no-referrer',
          permissionsPolicy: 'camera=(self), microphone=(), geolocation=()',
        }),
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
