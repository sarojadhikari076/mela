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

const nextConfig: NextConfig = {
  cacheComponents: true,
  env: { NEXT_PUBLIC_API_URL: process.env.API_URL ?? '' },
  partialPrefetching: true,
  poweredByHeader: false,
  typedRoutes: true,
  headers() {
    return Promise.resolve([{ source: '/(.*)', headers: securityHeaders(policy) }]);
  },
};

export default nextConfig;
