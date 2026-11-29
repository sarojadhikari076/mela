import { expo } from '@better-auth/expo';
import {
  AUTH_BASE_PATH,
  NATIVE_APP_IDS,
  NATIVE_APP_SCHEMES,
  PROXIED_BY_HEADER,
} from '@mela/contracts';
import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { organization, twoFactor } from 'better-auth/plugins';

import type { EnvService } from '#core/config/env.service.js';
import type { PrismaService } from '#core/database/prisma.service.js';
import { CLIENT_ADDRESS_HEADER } from '#core/http/client-address.js';
import type { RedisService } from '#core/redis/redis.service.js';

import {
  queueAccountEmail,
  SIGN_IN_METHOD_CHANGED_TOPIC,
  SOCIAL_PROVIDERS,
  TWO_FACTOR_CHANGED_TOPIC,
  TWO_FACTOR_PATHS,
} from './account-outbox.js';
import { appleClientSecret } from './apple-client-secret.js';
import { codeRouteBody } from './code-routes.js';
import { createRateLimitStorage } from './create-rate-limit-storage.js';
import { emailCodes, SEND_CODE_PATH } from './email-verification.js';
import { switchableAccounts } from './multi-session.js';
import { signInMethodOf, twoStepSessions } from './session-strength.js';
import { textedCodes } from './sign-in-codes.js';
import { adoptSignUpLanguage } from './sign-up-language.js';

const RATE_LIMIT_WINDOW_SECONDS = 60;
const SIGN_IN_LIMIT = 10;
/** Per address. Better Auth also locks an account for 15 minutes after 10 wrong codes. */
const TWO_FACTOR_LIMIT = 10;
/** Per address or number. Each one emails or texts someone, so it's kept low. */
const SEND_CODE_LIMIT = 3;
const SET_ACTIVE_PATH = '/organization/set-active';
const APPLE_ORIGIN = 'https://appleid.apple.com';

function isSocialProvider(providerId: string): providerId is (typeof SOCIAL_PROVIDERS)[number] {
  return (SOCIAL_PROVIDERS as readonly string[]).includes(providerId);
}

/** Apple sends a name only on the first sign-in, and the email can be a relay address. */
type AppleProfile = { name?: string; email?: unknown };

function fallbackName(email: unknown): string {
  return typeof email === 'string' ? (email.split('@')[0] ?? '') : '';
}

/**
 * Only providers with credentials are switched on, so a machine without them still runs. Doc 17
 * explains where each value comes from.
 */
/** The native apps' link schemes, as origins Better Auth trusts (decision 985). */
const NATIVE_ORIGINS = Object.values(NATIVE_APP_SCHEMES).map((scheme) => `${scheme}://`);

/** A comma-separated list as its entries, without blanks. */
function listOf(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

/**
 * Google and Apple, each when its credentials are set. Each takes a list of client ids: the first
 * runs the web's sign-in, and every one is accepted as the audience of an ID token, which is how
 * the native apps sign in, with the token their platform's own sheet gave them (decision 985).
 */
function socialProviders(env: EnvService) {
  const googleId = env.get('GOOGLE_CLIENT_ID');
  const googleSecret = env.get('GOOGLE_CLIENT_SECRET');
  const appleId = env.get('APPLE_CLIENT_ID');
  const teamId = env.get('APPLE_TEAM_ID');
  const keyId = env.get('APPLE_KEY_ID');
  const privateKey = env.get('APPLE_PRIVATE_KEY');

  return {
    ...(googleId &&
      googleSecret && {
        google: {
          clientId: [googleId, ...listOf(env.get('GOOGLE_NATIVE_CLIENT_IDS'))],
          clientSecret: googleSecret,
          // Someone with two Google accounts gets to choose, rather than being signed in silently.
          prompt: 'select_account' as const,
        },
      }),
    ...(appleId &&
      teamId &&
      keyId &&
      privateKey && {
        apple: {
          clientId: [appleId, ...Object.values(NATIVE_APP_IDS)],
          // Made at boot and good for 180 days, so the API must restart within that. Doc 16.
          clientSecret: appleClientSecret({ clientId: appleId, teamId, keyId, privateKey }),
          mapProfileToUser: ({ name, email }: AppleProfile) =>
            name ? {} : { name: fallbackName(email) },
        },
      }),
  };
}

/**
 * A Google or Apple sign-in that joined an account whose address nobody had proved: whoever made it
 * that way could still hold a session, so every one ends before the person's own begins, and the
 * provider's word proves the address (ADR 0015).
 */
async function claimUnprovedAccount(prisma: PrismaService, userId: string): Promise<void> {
  const { count } = await prisma.user.updateMany({
    where: { id: userId, emailVerified: false },
    data: { emailVerified: true },
  });

  if (count > 0) {
    await prisma.session.deleteMany({ where: { userId } });
  }
}

/** A disabled account's guard, how each session began, and the account emails each change queues. */
function databaseHooks(prisma: PrismaService): BetterAuthOptions['databaseHooks'] {
  return {
    session: {
      create: {
        before: async (session, context) => {
          // Mela staff can disable an account. Its sessions are removed then, and this stops
          // any new one, whichever way they sign in. Decision 273.
          const user = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { disabledAt: true },
          });

          if (user?.disabledAt) {
            throw new APIError('FORBIDDEN', {
              code: 'ACCOUNT_DISABLED',
              message: 'This account is disabled. Contact Mela support.',
            });
          }

          // How it began decides whether protected work asks for two-step (ADR 0015).
          return {
            data: {
              ...session,
              signInMethod: signInMethodOf(context ?? null, session.signInMethod),
            },
          };
        },
      },
    },
    user: {
      create: {
        after: async (user, context) => {
          await adoptSignUpLanguage(prisma, user.id, context?.headers);
        },
      },
      update: {
        after: async (user, context) => {
          if (context && TWO_FACTOR_PATHS.includes(context.path)) {
            await queueAccountEmail(prisma, TWO_FACTOR_CHANGED_TOPIC, {
              userId: user.id,
              isEnabled: user.twoFactorEnabled === true,
              at: new Date().toISOString(),
            });
          }
        },
      },
    },
    account: {
      // A sign-up with Google makes an account too. The worker tells the two apart by age.
      create: {
        after: async ({ userId, providerId, createdAt }) => {
          if (isSocialProvider(providerId)) {
            await claimUnprovedAccount(prisma, userId);
            await queueAccountEmail(prisma, SIGN_IN_METHOD_CHANGED_TOPIC, {
              userId,
              provider: providerId,
              isConnected: true,
              at: createdAt.toISOString(),
            });
          }
        },
      },
      delete: {
        after: async ({ userId, providerId }) => {
          if (isSocialProvider(providerId)) {
            await queueAccountEmail(prisma, SIGN_IN_METHOD_CHANGED_TOPIC, {
              userId,
              provider: providerId,
              isConnected: false,
              at: new Date().toISOString(),
            });
          }
        },
      },
    },
  };
}

function rateLimit(redis: RedisService, env: EnvService): BetterAuthOptions['rateLimit'] {
  return {
    enabled: env.get('RATE_LIMITS') === 'on',
    customStorage: createRateLimitStorage(redis),
    customRules: {
      '/sign-in/social': { window: RATE_LIMIT_WINDOW_SECONDS, max: SIGN_IN_LIMIT },
      '/two-factor/verify-totp': { window: RATE_LIMIT_WINDOW_SECONDS, max: TWO_FACTOR_LIMIT },
      '/two-factor/verify-backup-code': {
        window: RATE_LIMIT_WINDOW_SECONDS,
        max: TWO_FACTOR_LIMIT,
      },
      '/two-factor/enable': { window: RATE_LIMIT_WINDOW_SECONDS, max: TWO_FACTOR_LIMIT },
      '/two-factor/disable': { window: RATE_LIMIT_WINDOW_SECONDS, max: TWO_FACTOR_LIMIT },
      // Each one emails or texts someone, at Mela's cost; each wrong code also counts against it.
      [SEND_CODE_PATH]: { window: RATE_LIMIT_WINDOW_SECONDS, max: SEND_CODE_LIMIT },
      '/sign-in/email-otp': { window: RATE_LIMIT_WINDOW_SECONDS, max: TWO_FACTOR_LIMIT },
      '/phone-number/send-otp': { window: RATE_LIMIT_WINDOW_SECONDS, max: SEND_CODE_LIMIT },
      '/phone-number/verify': { window: RATE_LIMIT_WINDOW_SECONDS, max: TWO_FACTOR_LIMIT },
    },
  };
}

/** Rules Better Auth can't know: which of its routes stay closed, and the shared schemas. */
function requestRules() {
  return createAuthMiddleware((context) => {
    let rewritten: { context: typeof context } | undefined;

    // The organizations module owns these rules, so only this session setting stays open.
    if (context.path.startsWith('/organization/') && context.path !== SET_ACTIVE_PATH) {
      throw new APIError('NOT_FOUND');
    }

    // A name is changed through `PATCH /v1/me`, which holds it to the shared schema.
    if (context.path === '/update-user') {
      throw new APIError('NOT_FOUND');
    }

    // A code signs anyone in, or makes their account, and moves no address (ADR 0015).
    const codeBody = codeRouteBody(context.path, context.body);

    if (codeBody) {
      rewritten = { context: { ...context, body: codeBody } };
    }

    return Promise.resolve(rewritten);
  });
}

export function createAuth(prisma: PrismaService, redis: RedisService, env: EnvService) {
  return betterAuth({
    appName: 'Mela',
    baseURL: env.get('API_URL'),
    basePath: AUTH_BASE_PATH,
    secret: env.get('BETTER_AUTH_SECRET'),
    // The apps people sign in to, and the storefront only on a call its own proxy sent on, so a
    // script on its site can't sign anyone in or out through the dashboard's (decision 1046).
    trustedOrigins: (request) => [
      env.get('DASHBOARD_URL'),
      env.get('DOOR_URL'),
      ...NATIVE_ORIGINS,
      // Apple posts its answer back to the API from its own site.
      ...(env.get('APPLE_CLIENT_ID') ? [APPLE_ORIGIN] : []),
      ...(request?.headers.get(PROXIED_BY_HEADER) === 'web' ? [env.get('WEB_URL')] : []),
    ],
    database: prismaAdapter(prisma, { provider: 'postgresql' }),
    advanced: {
      // Primary keys are UUIDv7, generated by Prisma from the schema: with `uuid`, Better Auth
      // leaves PostgreSQL's rows to it, and shapes the ids it must derive itself (the lock an
      // emailed code takes as it proves an account's address) as UUIDs the columns accept.
      database: { generateId: 'uuid' },
      // Better Auth skips origin and redirect checks under NODE_ENV=test. Tests must prove them.
      disableOriginCheck: false,
      // Set by the API from Express's own reading of the proxy chain, never by the client.
      ipAddress: { ipAddressHeaders: [CLIENT_ADDRESS_HEADER] },
    },
    // Nobody signs in with a password (ADR 0015): a code by email or text, or Google or Apple.
    emailAndPassword: { enabled: false },
    socialProviders: socialProviders(env),
    session: {
      // How the session began, and when it passed two-step: written by the API, never sent.
      additionalFields: {
        signInMethod: { type: 'string', required: false, input: false },
        twoStepAt: { type: 'date', required: false, input: false },
      },
    },
    // Each runs after Better Auth's write commits, and only queues an email. Decision 257.
    databaseHooks: databaseHooks(prisma),
    // Reset tokens, 2FA challenges and trusted devices are kept as hashes, so a copy of the
    // database can't be used to take over an account.
    verification: { storeIdentifier: 'hashed' },
    account: {
      // One account a person (ADR 0015): Google or Apple, vouching for the address, joins the
      // account it already has, made by a code or the other provider. An account whose address
      // nobody proved loses every session as it is joined (`claimUnprovedAccount`).
      accountLinking: { enabled: true, trustedProviders: ['google', 'apple'] },
      // Google's and Apple's tokens are stored by Better Auth and read by nothing here. Encrypted,
      // a copy of the database holds nothing that can be replayed at the provider.
      encryptOAuthTokens: true,
    },
    // On wherever ours are: everywhere deployed, and off locally, where every browser test signs in
    // from one address. Better Auth's own default is production only.
    rateLimit: rateLimit(redis, env),
    hooks: { before: requestRules() },
    plugins: [
      organization(),
      // An authenticator app, with backup codes, set up and changed by a signed-in session, since
      // nobody has a password to confirm with (ADR 0015). Two-step by email stays off: it would be
      // only as safe as the inbox a code already proves. Doc 14, decision 247.
      twoFactor({
        issuer: 'Mela',
        allowPasswordless: true,
        backupCodeOptions: { storeBackupCodes: 'encrypted' },
      }),
      // A code's session passes two-step here, for protected work (ADR 0015).
      twoStepSessions(prisma),
      ...switchableAccounts(),
      // Anyone's sign-in by an emailed or texted code, which makes their account if it's new.
      emailCodes(prisma, env),
      textedCodes(prisma, env),
      // Reads the origin the native apps name in `expo-origin`, since an app sends no `Origin`.
      expo(),
    ],
  });
}
