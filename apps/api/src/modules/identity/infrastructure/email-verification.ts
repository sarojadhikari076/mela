import { emailOTP } from 'better-auth/plugins';

import type { EnvService } from '#core/config/env.service.js';
import type { PrismaService } from '#core/database/prisma.service.js';

import { queueSignInCode, signInPageOf } from './sign-in-codes.js';

/** Better Auth's three, raised to five: a code is typed from another screen, so slips happen. */
const ALLOWED_ATTEMPTS = 5;

/** A code's life, as long as a texted one's: enough to switch to the inbox and back. */
const EMAIL_CODE_MINUTES = 10;

/**
 * The email-code routes that would let a code do more than sign someone in: reset a password,
 * confirm an address on its own, or change an address. Closed (ADR 0015, decision 761).
 */
const CLOSED_EMAIL_CODE_PATHS: readonly string[] = [
  '/email-otp/request-password-reset',
  '/forget-password/email-otp',
  '/email-otp/reset-password',
  '/email-otp/check-verification-otp',
  '/email-otp/verify-email',
  '/email-otp/request-email-change',
  '/email-otp/change-email',
];

export const SEND_CODE_PATH = '/email-otp/send-verification-otp';

/** A closed route, or a code asked for anything but signing in. */
export function isClosedEmailCodeRoute(path: string, body: unknown): boolean {
  if (CLOSED_EMAIL_CODE_PATHS.includes(path)) {
    return true;
  }

  return path === SEND_CODE_PATH && (body as { type?: unknown } | null)?.type !== 'sign-in';
}

/**
 * Codes by email (decision 1034, ADR 0015): one signs anyone in, making their account if it's
 * new, the email carrying a button that signs in at a press on the web page that asked. Kept
 * hashed, so a copy of the database holds none that work.
 */
export function emailCodes(prisma: PrismaService, env: EnvService) {
  const secret = env.get('BETTER_AUTH_SECRET');

  return emailOTP({
    otpLength: 6,
    expiresIn: EMAIL_CODE_MINUTES * 60,
    allowedAttempts: ALLOWED_ATTEMPTS,
    storeOTP: 'hashed',
    sendVerificationOTP: ({ email, otp }, context) =>
      queueSignInCode(prisma, secret, {
        contact: { email },
        code: otp,
        headers: context?.headers,
        signInPage: signInPageOf(env, context?.headers),
      }),
  });
}
