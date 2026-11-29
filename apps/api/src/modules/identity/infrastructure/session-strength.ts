import { SESSION_METHODS, type SessionMethod } from '@mela/contracts';
import type { BetterAuthPlugin } from 'better-auth';
import { APIError, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api';

import type { PrismaService } from '#core/database/prisma.service.js';

import { TwoStepNeededError } from '../domain/identity-errors.js';
import { hasPassed } from '../domain/session-strength.js';

/**
 * How strong a session is (ADR 0015). Everyone signs in the same ways, and nobody with a password:
 * a code emailed or texted (or the link beside an emailed one), or Google or Apple. A code proves
 * the inbox or the phone, so for an owner's, an admin's, finance's or Mela staff's protected work
 * the session also passes the authenticator app once; Google and Apple checked who it is already
 * (decision 249). Each session records which it was, and when it passed two-step.
 */

/** The routes that start one with a provider: its redirect back, or a native app's ID token. */
const PROVIDER_PATHS: ReadonlySet<string> = new Set(['/callback/:id', '/sign-in/social']);

const PROVIDERS: Record<string, SessionMethod> = { google: 'GOOGLE', apple: 'APPLE' };

type SessionContext = {
  path?: string;
  params?: Record<string, unknown>;
  body?: unknown;
} | null;

const isSessionMethod = (value: unknown): value is SessionMethod =>
  SESSION_METHODS.some((method) => method === value);

/**
 * The method a new session was started with, from the route Better Auth made it on. A code's
 * (`/sign-in/email-otp`, `/phone-number/verify`), and any other route Better Auth may make one on,
 * is held to a code's rule. A copy Better Auth makes to replace a session, as the authenticator
 * app is set up or turned off, keeps the method of the one it copies (`copied`).
 */
export function signInMethodOf(context: SessionContext, copied?: unknown): SessionMethod {
  if (isSessionMethod(copied)) {
    return copied;
  }

  const path = context?.path ?? '';

  if (PROVIDER_PATHS.has(path)) {
    const provider =
      context?.params?.id ?? (context?.body as { provider?: unknown } | null)?.provider;

    return (typeof provider === 'string' && PROVIDERS[provider]) || 'CODE';
  }

  return 'CODE';
}

/** Where Better Auth checks the authenticator app's code, or a backup code, for a session. */
const TWO_STEP_PATHS: ReadonlySet<string> = new Set([
  '/two-factor/verify-totp',
  '/two-factor/verify-backup-code',
]);

/**
 * Where the authenticator app is read or changed: its secret, new backup codes, turning it off,
 * or setting it up afresh. None asks for a password (ADR 0015), so the session must have passed.
 */
const GUARDED_PATHS: ReadonlySet<string> = new Set([
  '/two-factor/get-totp-uri',
  '/two-factor/generate-backup-codes',
  '/two-factor/disable',
  '/two-factor/enable',
]);

/**
 * Stops a session that hasn't passed two-step from reading or changing an authenticator app that
 * is set up: else a code to the inbox alone could turn the second step off, or copy its secret.
 * Setting the app up the first time needs nothing more than being signed in.
 */
const guardTheApp = createAuthMiddleware(async (ctx) => {
  const session = await getSessionFromCtx(ctx);
  const user = session?.user as { twoFactorEnabled?: boolean | null } | undefined;

  if (session && user?.twoFactorEnabled === true && !hasPassed(session.session)) {
    const refusal = new TwoStepNeededError();

    throw new APIError('FORBIDDEN', { code: refusal.code, message: refusal.title });
  }
});

/**
 * Stamps the session when the authenticator app's code, or a backup code, is right: on a signed-in
 * session Better Auth checks it (with its own attempts limit and lockout) and changes nothing, so
 * this is the one place a session passes two-step. Setting the app up ends in the same check.
 */
export function twoStepSessions(prisma: PrismaService): BetterAuthPlugin {
  return {
    id: 'two-step-sessions',
    hooks: {
      before: [
        { matcher: (context) => GUARDED_PATHS.has(context.path ?? ''), handler: guardTheApp },
      ],
      after: [
        {
          matcher: (context) => TWO_STEP_PATHS.has(context.path ?? ''),
          handler: createAuthMiddleware(async (ctx) => {
            if (ctx.context.returned instanceof APIError || ctx.context.returned instanceof Error) {
              return;
            }

            // Confirming the app as it is set up replaces the session with a copy, the one to stamp.
            const session = ctx.context.newSession ?? (await getSessionFromCtx(ctx));

            if (!session) {
              return;
            }

            await prisma.session.updateMany({
              where: { id: session.session.id, userId: session.user.id },
              data: { twoStepAt: new Date() },
            });
          }),
        },
      ],
    },
  };
}
