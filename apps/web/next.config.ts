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
  cacheComponents: true,
  env: { NEXT_PUBLIC_API_URL: process.env.API_URL ?? '' },
  partialPrefetching: true,
  poweredByHeader: false,
  typedRoutes: true,
};

export default nextConfig;
