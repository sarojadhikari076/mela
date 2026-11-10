import { Module } from '@nestjs/common';
import { ThrottlerModule, minutes } from '@nestjs/throttler';
import type { Request } from 'express';

import { EnvService } from '../config/env.service.js';

import { RedisThrottlerStorage } from './redis-throttler-storage.js';
import { verifiedSessionToken } from './session-cookie.js';

/** Each route has its own count. Routes worth guessing at set tighter limits with `@Throttle`. */
const REQUESTS_PER_MINUTE = 600;

/**
 * Who a request is counted as. Pages render on the Next server, so every organiser's server-side
 * read arrives from one address; a verified session tells them apart, and anyone without one is
 * counted by address, as a buyer calling directly is.
 *
 * It must be the *verified* session — see `session-cookie.ts` for why the unverified cookie this
 * used to return defeated every limit in this file.
 */
function trackerFor(request: Record<string, unknown>, secret: string): string {
  // `@nestjs/throttler` types the request as `Record<string, unknown>`, while what it passes is an
  // Express request. `Record<string, unknown>` is not a supertype of `Request`, so there is no
  // narrowing that gets from one to the other; the alternative is reading the properties back out
  // as `unknown` and type-guarding a shape we already know.
  // eslint-disable-next-line no-restricted-syntax -- forced by @nestjs/throttler's signature
  const { headers, ip } = request as unknown as Pick<Request, 'headers' | 'ip'>;

  return verifiedSessionToken(headers.cookie, secret) ?? ip ?? 'unknown';
}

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
        // Supplied here rather than by subclassing the guard, because this is the one place the
        // signing secret is already to hand. The guard that resolves sessions properly runs after
        // the throttler, so it cannot be the source of identity for it.
        getTracker: (request: Record<string, unknown>) =>
          trackerFor(request, env.get('BETTER_AUTH_SECRET')),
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
/**
 * Adding a guest can send them a ticket, and an upload can send two thousand. Enough for a team
 * working through a list by hand, and far too few to use Mela as a way to mail strangers.
 */
export const GUEST_LIMIT = { default: { limit: 60, ttl: minutes(1) } };
export const GUEST_IMPORT_LIMIT = { default: { limit: 5, ttl: minutes(10) } };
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
