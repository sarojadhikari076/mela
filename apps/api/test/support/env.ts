import 'reflect-metadata';

import { randomBytes } from 'node:crypto';

import { inject } from 'vitest';

/**
 * The containers' pooled endpoint, unless a run deliberately names another database.
 *
 * `Object.assign` below overwrites whatever the caller passed, so `DATABASE_URL` alone would leave
 * the proof `runbooks/first-deployment.md` asks for — `transactions.test.ts` against Neon's pooled
 * endpoint — testing a local container instead, and passing. A proof that cannot fail proves
 * nothing, and this one stands in front of every sale. Doc 14, decision 384.
 *
 * `TARGET_DATABASE_URL` is a separate name on purpose. `DATABASE_URL` is in every `.env` on every
 * machine, so honouring that one would mean a stray value could silently point the whole suite at
 * a real database; this has to be typed on the command line that means it. The containers still
 * start, and `globalSetup` still migrates *them*, so a remote target has to be migrated first --
 * the runbook does that in the line above.
 */
const databaseUrl = process.env.TARGET_DATABASE_URL ?? inject('databaseUrl');

Object.assign(process.env, {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  API_URL: 'http://localhost:4000',
  WEB_URL: 'http://localhost:3000',
  DASHBOARD_URL: 'http://localhost:3001',
  DOOR_URL: 'http://localhost:3002',
  DATABASE_URL: databaseUrl,
  REDIS_URL: inject('redisUrl'),
  BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
  // Discovery's tests change a listing and read it at once; `discovery-load.test.ts` keeps it.
  DISCOVERY_CACHE_SECONDS: '0',
  TICKET_SIGNING_SECRET: randomBytes(32).toString('hex'),
  STRIPE_SECRET_KEY: 'sk_test_not_a_real_key',
  STRIPE_WEBHOOK_SECRET: 'whsec_integration_test',
  STRIPE_PUBLISHABLE_KEY: 'pk_test_integration',
  STORAGE_ENDPOINT: inject('storageEndpoint'),
  STORAGE_REGION: 'auto',
  STORAGE_ACCESS_KEY_ID: 'mela',
  STORAGE_SECRET_ACCESS_KEY: 'mela-local-only',
  STORAGE_UPLOADS_BUCKET: 'mela-uploads',
  STORAGE_PUBLIC_BUCKET: 'mela-public',
  STORAGE_PUBLIC_URL: `${inject('storageEndpoint')}/mela-public`,
});

// Tests pretend to be many buyers with X-Forwarded-For, sent from this machine.
process.env.TRUSTED_PROXIES ??= 'loopback';

// Tests run from one address. `rate-limit.test.ts` turns limits on for itself.
process.env.RATE_LIMITS ??= 'off';

// Test accounts sign in by a code alone. `two-factor.test.ts` requires two-step for itself.
process.env.TWO_FACTOR_REQUIRED ??= 'off';
