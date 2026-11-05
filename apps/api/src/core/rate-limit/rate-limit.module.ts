import { Module } from '@nestjs/common';
import { ThrottlerModule, minutes } from '@nestjs/throttler';

import { EnvService } from '../config/env.service.js';

import { RedisThrottlerStorage } from './redis-throttler-storage.js';

/** Each route has its own count. Routes worth guessing at set tighter limits with `@Throttle`. */
const REQUESTS_PER_MINUTE = 600;

@Module({ providers: [RedisThrottlerStorage], exports: [RedisThrottlerStorage] })
class ThrottlerStorageModule {}

@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      imports: [ThrottlerStorageModule],
      inject: [EnvService, RedisThrottlerStorage],
      useFactory: (env: EnvService, storage: RedisThrottlerStorage) => ({
        throttlers: [{ ttl: minutes(1), limit: REQUESTS_PER_MINUTE }],
        storage,
        skipIf: () => env.get('RATE_LIMITS') === 'off',
      }),
    }),
  ],
  exports: [ThrottlerModule],
})
export class RateLimitModule {}

/** Each tight enough to stop a script, and loose enough for a family at one address. */
export const CHECKOUT_LIMIT = { default: { limit: 20, ttl: minutes(1) } };
export const PROMO_CODE_LIMIT = { default: { limit: 10, ttl: minutes(1) } };
export const INVITATION_LIMIT = { default: { limit: 20, ttl: minutes(1) } };
export const ORDER_EMAIL_LIMIT = { default: { limit: 10, ttl: minutes(1) } };
export const TICKET_LOOKUP_LIMIT = { default: { limit: 10, ttl: minutes(1) } };
/** Several phones at one gate share an address, and a busy gate scans quickly. */
export const CHECKIN_LIMIT = { default: { limit: 1200, ttl: minutes(1) } };
export const ORDER_LOOKUP_LIMIT = { default: { limit: 60, ttl: minutes(1) } };
/** Decision 265: enough for a family reporting from one phone, too few for a script. */
export const ISSUE_REPORT_LIMIT = { default: { limit: 5, ttl: minutes(10) } };
/** Reading a report and replying by its private link. */
export const ISSUE_LINK_LIMIT = { default: { limit: 30, ttl: minutes(1) } };
/** Each stream is long-lived, so this only stops a client reconnecting in a loop. */
export const LIVE_LIMIT = { default: { limit: 30, ttl: minutes(1) } };
