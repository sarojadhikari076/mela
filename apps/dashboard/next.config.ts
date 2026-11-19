import { existsSync } from 'node:fs';
import path from 'node:path';
import { loadEnvFile } from 'node:process';

import { securityHeaders } from '@mela/ui/content-security-policy';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

// Local settings live in one file at the repository root. Hosts set real environment variables.
const rootEnvFile = path.resolve(process.cwd(), '../../.env');

if (existsSync(rootEnvFile)) {
  loadEnvFile(rootEnvFile);
}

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
  /*
   * Pages that moved under Settings (decision 841), kept for links in emails already sent and in
   * people's bookmarks. Next passes the query on, so a filtered audit log stays filtered.
   * Temporary for one release, then permanent.
   */
  redirects: () =>
    Promise.resolve([
      { source: '/team', destination: '/settings/team', permanent: false },
      { source: '/audit-log', destination: '/settings/activity', permanent: false },
      // Account › Security since decision 844; a provider's `?error=` comes along.
      { source: '/security', destination: '/account/security', permanent: false },
    ]),
  /*
   * On every response, static files and prefetches included. The policy itself is set per page by
   * `proxy.ts`, because it carries that request's nonce.
   */
  headers() {
    return Promise.resolve([{ source: '/(.*)', headers: securityHeaders(null) }]);
  },
};

/** Its words in English or Nepali, the account's choice, with no language in the address (442). */
const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

export default withNextIntl(nextConfig);
