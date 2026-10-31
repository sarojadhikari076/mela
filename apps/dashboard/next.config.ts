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
  // The browser calls Better Auth directly. Server code reads API_URL at request time.
  env: { NEXT_PUBLIC_API_URL: process.env.API_URL ?? '' },
  typedRoutes: true,
};

export default nextConfig;
