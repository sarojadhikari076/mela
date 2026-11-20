import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { loadEnvFile } from 'node:process';

import {
  contentSecurityPolicy,
  isHttps,
  originsOf,
  securityHeaders,
} from '@mela/ui/content-security-policy';
import { missingBuildEnv, missingBuildEnvMessage } from '@mela/ui/required-build-env';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

// Local settings live in one file at the repository root. Hosts set real environment variables.
const rootEnvFile = path.resolve(process.cwd(), '../../.env');

if (existsSync(rootEnvFile)) {
  loadEnvFile(rootEnvFile);
}

/**
 * What the storefront bakes in, and will not build without. `@mela/ui/required-build-env` says why.
 * `next dev` is left forgiving on purpose: a missing value there is visible in seconds.
 *
 * **This also fires during `lint` and `typecheck`**, because both run `next typegen`, which loads
 * this file. There is no way to tell them apart from here — during `next build` and during
 * `next typegen` alike, `NEXT_PHASE` is undefined and `NODE_ENV` is `production`, so a
 * `NEXT_PHASE` gate would silently switch the guard off for the build as well. So every task that
 * loads this config needs the settings, which is why `turbo.json` declares them on `lint`,
 * `typecheck` and `build`, and why CI copies `.env.example` before running them — the same thing
 * a fresh clone does.
 */
const REQUIRED = {
  API_URL: 'the browser calls this app and Next proxies /v1 to it, so without it every call 404s',
  WEB_URL: "this app's own address, for canonical links, share cards and Stripe's wallet domain",
  DASHBOARD_URL: 'where "Start selling, free" and every other organiser link point',
  STORAGE_PUBLIC_URL: 'the image host Next may resize from, and the img-src that lets covers load',
};

if (process.env.NODE_ENV === 'production') {
  const missing = missingBuildEnv(REQUIRED, process.env);

  if (missing.length > 0) {
    throw new Error(missingBuildEnvMessage('The storefront', REQUIRED, missing));
  }
}

// Stripe's Payment Element, as Stripe's own CSP guide lists it.
const STRIPE_SCRIPTS = ['https://js.stripe.com', 'https://*.js.stripe.com'];
const STRIPE_FRAMES = [...STRIPE_SCRIPTS, 'https://hooks.stripe.com'];

/**
 * eSewa's payment form, on its test server and its live one. The buyer's browser posts the signed
 * form there, which is the only way eSewa takes a payment (doc 14, decision 437).
 */
const ESEWA_FORMS = ['https://rc-epay.esewa.com.np', 'https://epay.esewa.com.np'];

/**
 * Cloudflare Turnstile, and **only when there is a site key**, so a deployment with no bot check
 * does not carry the allowance for another origin (doc 18, Phase 7 item 2).
 */
const TURNSTILE = process.env.TURNSTILE_SITE_KEY ? ['https://challenges.cloudflare.com'] : [];

// No nonce, because event pages are cached for everyone (doc 14, decisions 118 and 280).
const policy = contentSecurityPolicy({
  // A family's QR image goes straight to storage, as the dashboard's uploads do (decision 963).
  connect: ['https://api.stripe.com', ...originsOf(process.env.STORAGE_ENDPOINT)],
  images: [...originsOf(process.env.STORAGE_PUBLIC_URL), 'https://*.stripe.com'],
  scripts: [...STRIPE_SCRIPTS, ...TURNSTILE],
  frames: [...STRIPE_FRAMES, ...TURNSTILE],
  forms: ESEWA_FORMS,
  isSecure: isHttps(process.env.WEB_URL),
  isDevelopment: process.env.NODE_ENV === 'development',
});

/**
 * Covers are stored once, at full size, so Next.js resizes them for each screen. Only our own
 * storage is allowed. Local storage runs on localhost, which Next.js refuses to fetch unless told,
 * so that's allowed only when the storage itself is local (doc 14, decision 288).
 */
function storageImages(publicUrl: string | undefined): NextConfig['images'] {
  if (!publicUrl) {
    return { unoptimized: true };
  }

  const { protocol, hostname, port, pathname } = new URL(publicUrl);

  return {
    remotePatterns: [
      {
        protocol: protocol === 'https:' ? 'https' : 'http',
        hostname,
        port,
        pathname: `${pathname.replace(/\/$/, '')}/**`,
      },
    ],
    dangerouslyAllowLocalIP: ['localhost', '127.0.0.1', '[::1]'].includes(hostname),
  };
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
  cacheComponents: true,
  images: storageImages(process.env.STORAGE_PUBLIC_URL),
  env: {
    NEXT_PUBLIC_API_URL: '',
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.TURNSTILE_SITE_KEY ?? '',
    // The family's gift table keeps one service-worker cache a build (decision 952).
    NEXT_PUBLIC_BUILD_NAME: process.env.VERCEL_GIT_COMMIT_SHA ?? randomUUID(),
  },
  partialPrefetching: true,
  poweredByHeader: false,
  /**
   * HarfBuzz, for the share cards (decision 587), finds its WebAssembly beside itself through
   * `import.meta.url`. Bundled, that address becomes a `/_next/static` URL, which Node can't read
   * from disk, so the package is loaded from `node_modules` as it is.
   */
  serverExternalPackages: ['harfbuzzjs'],
  /**
   * The cards are built ahead and kept for 30 days, then drawn again on a request, which reads
   * their fonts from disk by a path nothing imports, so the server's files are told to keep them.
   */
  outputFileTracingIncludes: {
    '/\\[locale\\]/**/*-image': ['./src/app/fonts/**/*.ttf'],
  },
  rewrites: () =>
    Promise.resolve(apiUrl ? [{ source: '/v1/:path*', destination: `${apiUrl}/v1/:path*` }] : []),
  typedRoutes: true,
  headers() {
    return Promise.resolve([{ source: '/(.*)', headers: securityHeaders(policy) }]);
  },
};

/** Where next-intl finds each request's language and messages (decision 440). */
const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

export default withNextIntl(nextConfig);
