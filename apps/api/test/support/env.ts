import 'reflect-metadata';

import { randomBytes } from 'node:crypto';

import { inject } from 'vitest';

Object.assign(process.env, {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  API_URL: 'http://localhost:4000',
  WEB_URL: 'http://localhost:3000',
  DASHBOARD_URL: 'http://localhost:3001',
  DOOR_URL: 'http://localhost:3002',
  DATABASE_URL: inject('databaseUrl'),
  REDIS_URL: inject('redisUrl'),
  BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
  TICKET_SIGNING_SECRET: randomBytes(32).toString('hex'),
  STRIPE_SECRET_KEY: 'sk_test_not_a_real_key',
  STRIPE_WEBHOOK_SECRET: 'whsec_integration_test',
  STRIPE_PUBLISHABLE_KEY: 'pk_test_integration',
  STORAGE_ENDPOINT: inject('storageEndpoint'),
  STORAGE_REGION: 'auto',
  STORAGE_ACCESS_KEY_ID: 'ticketpulse',
  STORAGE_SECRET_ACCESS_KEY: 'ticketpulse-local-only',
  STORAGE_UPLOADS_BUCKET: 'ticketpulse-uploads',
  STORAGE_PUBLIC_BUCKET: 'ticketpulse-public',
  STORAGE_PUBLIC_URL: `${inject('storageEndpoint')}/ticketpulse-public`,
});

// Tests pretend to be many buyers with X-Forwarded-For, sent from this machine.
process.env.TRUSTED_PROXIES ??= 'loopback';

// Tests run from one address. `rate-limit.test.ts` turns limits on for itself.
process.env.RATE_LIMITS ??= 'off';

// Test accounts sign in with a password alone. `two-factor.test.ts` requires it for itself.
process.env.TWO_FACTOR_REQUIRED ??= 'off';
