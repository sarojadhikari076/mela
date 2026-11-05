import { existsSync } from 'node:fs';
import path from 'node:path';
import { loadEnvFile } from 'node:process';

import {
  contentSecurityPolicy,
  originsOf,
  securityHeaders,
} from '@ticketpulse/ui/content-security-policy';
import type { NextConfig } from 'next';

// Local settings live in one file at the repository root. Hosts set real environment variables.
const rootEnvFile = path.resolve(process.cwd(), '../../.env');

if (existsSync(rootEnvFile)) {
  loadEnvFile(rootEnvFile);
}

// Stripe's Payment Element, as Stripe's own CSP guide lists it.
const STRIPE_SCRIPTS = ['https://js.stripe.com', 'https://*.js.stripe.com'];
const STRIPE_FRAMES = [...STRIPE_SCRIPTS, 'https://hooks.stripe.com'];

// No nonce, because event pages are cached for everyone (doc 14, decisions 118 and 280).
const policy = contentSecurityPolicy({
  connect: [...originsOf(process.env.API_URL), 'https://api.stripe.com'],
  images: [...originsOf(process.env.STORAGE_PUBLIC_URL), 'https://*.stripe.com'],
  scripts: STRIPE_SCRIPTS,
  frames: STRIPE_FRAMES,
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

const nextConfig: NextConfig = {
  cacheComponents: true,
  images: storageImages(process.env.STORAGE_PUBLIC_URL),
  env: { NEXT_PUBLIC_API_URL: process.env.API_URL ?? '' },
  partialPrefetching: true,
  poweredByHeader: false,
  typedRoutes: true,
  headers() {
    return Promise.resolve([{ source: '/(.*)', headers: securityHeaders(policy) }]);
  },
};

export default nextConfig;
