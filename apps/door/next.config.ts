import { existsSync } from 'node:fs';
import path from 'node:path';
import { loadEnvFile } from 'node:process';

import type { NextConfig } from 'next';

// Local settings live in one file at the repository root. Hosts set real environment variables.
const rootEnvFile = path.resolve(process.cwd(), '../../.env');

if (existsSync(rootEnvFile)) {
  loadEnvFile(rootEnvFile);
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: { NEXT_PUBLIC_API_URL: process.env.API_URL ?? '' },
  typedRoutes: true,
  headers() {
    return Promise.resolve([
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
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
