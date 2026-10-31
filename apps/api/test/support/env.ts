import 'reflect-metadata';

import { randomBytes } from 'node:crypto';

import { inject } from 'vitest';

Object.assign(process.env, {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  API_URL: 'http://localhost:4000',
  WEB_URL: 'http://localhost:3000',
  DASHBOARD_URL: 'http://localhost:3001',
  DATABASE_URL: inject('databaseUrl'),
  REDIS_URL: inject('redisUrl'),
  BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
});
