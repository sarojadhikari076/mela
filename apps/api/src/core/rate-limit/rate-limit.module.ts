import { Module, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ThrottlerModule, minutes } from '@nestjs/throttler';
import type { Request } from 'express';

import { POLICY_KEY, type Policy } from '../authorization/policy.js';
import { EnvService } from '../config/env.service.js';

import { RedisThrottlerStorage } from './redis-throttler-storage.js';
import { verifiedSessionToken } from './session-cookie.js';
import { SessionOwners } from './session-owners.js';

/** Each route has its own count. Routes worth guessing at set tighter limits with `@Throttle`. */
const REQUESTS_PER_MINUTE = 600;

type TrackerArgs = {
  request: Record<string, unknown>;
  isPublic: boolean;
  secret: string;
  owners: SessionOwners;
};

/**
 * Who a request is counted as.
 *
 * **A route anyone may call is counted by address.** A session costs nothing to make and its
 * cookie stays signed after it expires, so counting those routes by session would give a caller a
 * fresh allowance for every sign-in: the report form, the ticket lookup and the promo code box are
 * all public, and all are limits on guessing or on sending email. Decision 418.
 *
 * **A route that needs signing in is counted by person.** Pages render on the Next server, so
 * every organiser's server-side read arrives from one address, and only the session tells them
 * apart. Counted by session, ten sign-ins a minute would bring ten fresh allowances for guest
 * imports, invitations and order emails, so the session is read back to its person (decision
 * 735). It must be the *verified* session; `session-cookie.ts` says why an unverified cookie
 * would defeat every limit in this file. A signed token with no session left counts by address.
 */
async function trackerFor({ request, isPublic, secret, owners }: TrackerArgs): Promise<string> {
  // `@nestjs/throttler` types the request as `Record<string, unknown>`, while what it passes is an
  // Express request. `Record<string, unknown>` is not a supertype of `Request`, so there is no
  // narrowing that gets from one to the other; the alternative is reading the properties back out
  // as `unknown` and type-guarding a shape we already know.
  // eslint-disable-next-line no-restricted-syntax -- forced by @nestjs/throttler's signature
  const { headers, ip } = request as unknown as Pick<Request, 'headers' | 'ip'>;
  const byAddress = ip ?? 'unknown';
  const token = isPublic ? null : verifiedSessionToken(headers.cookie, secret);
  const owner = token === null ? null : await owners.ownerOf(token);

  return owner === null ? byAddress : `user:${owner}`;
}

@Module({
  providers: [RedisThrottlerStorage, SessionOwners],
  exports: [RedisThrottlerStorage, SessionOwners],
})
class ThrottlerStorageModule {}

@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      imports: [ThrottlerStorageModule],
      inject: [EnvService, RedisThrottlerStorage, Reflector, SessionOwners],
      useFactory: (
        env: EnvService,
        storage: RedisThrottlerStorage,
        reflector: Reflector,
        owners: SessionOwners,
      ) => ({
        throttlers: [{ ttl: minutes(1), limit: REQUESTS_PER_MINUTE }],
        storage,
        skipIf: () => env.get('RATE_LIMITS') === 'off',
        // Supplied here rather than by subclassing the guard, because this is the one place the
        // signing secret is already to hand. The guard that resolves sessions properly runs after
        // the throttler, so it cannot be the source of identity for it.
        getTracker: (request: Record<string, unknown>, context: ExecutionContext) =>
          trackerFor({
            request,
            isPublic:
              reflector.getAllAndOverride<Policy | undefined>(POLICY_KEY, [
                context.getHandler(),
                context.getClass(),
              ])?.kind === 'public',
            secret: env.get('BETTER_AUTH_SECRET'),
            owners,
          }),
      }),
    }),
  ],
  exports: [ThrottlerModule],
})
export class RateLimitModule {}

/** Each tight enough to stop a script, and loose enough for a family at one address. */
export const CHECKOUT_LIMIT = { default: { limit: 20, ttl: minutes(1) } };
/**
 * Starting or confirming a payment asks the provider every time, and Mela has one Khalti and one
 * eSewa merchant key for every organiser. Counted by checkout, not address: a buyer needs a
 * handful, and no script can turn one checkout into hundreds of provider calls a minute. An id
 * with no valid token never reaches a provider, so making ids up gains nothing.
 */
export const PAYMENT_LIMIT = {
  default: {
    limit: 20,
    ttl: minutes(1),
    getTracker: ({ params }: Record<string, unknown>) =>
      `checkout:${String((params as { id?: unknown } | undefined)?.id)}`,
  },
};
export const PROMO_CODE_LIMIT = { default: { limit: 10, ttl: minutes(1) } };
/** Per address, on top of a checkout's own three codes and a number's five an hour (448). */
export const PHONE_CODE_LIMIT = { default: { limit: 10, ttl: minutes(10) } };
export const INVITATION_LIMIT = { default: { limit: 20, ttl: minutes(1) } };
/** A first password is set once (decision 1058); a few tries cover a slip, and nothing more. */
export const FIRST_PASSWORD_LIMIT = { default: { limit: 5, ttl: minutes(10) } };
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
/** A guest's blessing on a family's page from abroad (decision 961): a few, then a pause. */
export const BLESSING_LIMIT = { default: { limit: 5, ttl: minutes(10) } };
