import { ORGANISER_TERMS_VERSION } from '@mela/contracts';
import type { BetterAuthOptions } from 'better-auth';
import { symmetricEncrypt } from 'better-auth/crypto';
import { emailOTP } from 'better-auth/plugins';

import type { EnvService } from '#core/config/env.service.js';
import type { PrismaService } from '#core/database/prisma.service.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';

import { queueAccountEmail, USER_SIGNED_UP_TOPIC } from './account-outbox.js';

export const EMAIL_CODE_REQUESTED_TOPIC = 'email_code.requested';

/** Long enough to switch to the inbox and back, short enough to be little use later. */
export const EMAIL_CODE_MINUTES = 10;

/** Better Auth's three, raised to five: a code is typed from another screen, so slips happen. */
const ALLOWED_ATTEMPTS = 5;

/**
 * The email-code routes that would let a code do more than confirm an address: sign someone in
 * without a password, or reset one. Closed, so a code from the inbox is never a key to the
 * account (decision 761, as decision 247 keeps email codes out of two-step verification).
 */
const CLOSED_EMAIL_CODE_PATHS: readonly string[] = [
  '/sign-in/email-otp',
  '/email-otp/request-password-reset',
  '/forget-password/email-otp',
  '/email-otp/reset-password',
  '/email-otp/check-verification-otp',
  '/email-otp/request-email-change',
  '/email-otp/change-email',
];

export const SEND_CODE_PATH = '/email-otp/send-verification-otp';

/** A closed route, or a code asked for anything but confirming an address. */
export function isClosedEmailCodeRoute(path: string, body: unknown): boolean {
  if (CLOSED_EMAIL_CODE_PATHS.includes(path)) {
    return true;
  }

  return (
    path === SEND_CODE_PATH && (body as { type?: unknown } | null)?.type !== 'email-verification'
  );
}

type QueueCodeArgs = { email: string; otp: string };

/**
 * Queues the code for the worker, encrypted as a reset token is, since Better Auth keeps only its
 * hash. An address that is already confirmed is sent nothing, so the route can't be used to fill
 * someone's inbox.
 */
async function queueEmailCode(
  prisma: PrismaService,
  secret: string,
  { email, otp }: QueueCodeArgs,
): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email }, select: { emailVerified: true } });

  if (!user || user.emailVerified) {
    return;
  }

  const encryptedCode = await symmetricEncrypt({ key: secret, data: otp });

  await prisma.$transaction((transaction) =>
    writeOutboxEvent(transaction, EMAIL_CODE_REQUESTED_TOPIC, { email, encryptedCode }),
  );
}

/**
 * A new account confirms its address with a 6-digit code before it gets a session, so no
 * organisation is ever made from an address nobody has proved (decision 761). Confirming does not
 * sign in: the page signs in with the password next, which keeps two-step verification in the way.
 */
export function emailVerification(prisma: PrismaService): BetterAuthOptions['emailVerification'] {
  return {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: false,
    expiresIn: EMAIL_CODE_MINUTES * 60,
    // The welcome waits for a proved address. Google and Apple sign-ups are proved already.
    afterEmailVerification: (user) =>
      queueAccountEmail(prisma, USER_SIGNED_UP_TOPIC, { userId: user.id }),
  };
}

export function emailCodes(prisma: PrismaService, env: EnvService) {
  return emailOTP({
    overrideDefaultEmailVerification: true,
    disableSignUp: true,
    otpLength: 6,
    expiresIn: EMAIL_CODE_MINUTES * 60,
    allowedAttempts: ALLOWED_ATTEMPTS,
    storeOTP: 'hashed',
    sendVerificationOTP: ({ email, otp }) =>
      queueEmailCode(prisma, env.get('BETTER_AUTH_SECRET'), { email, otp }),
  });
}

type SignedUpUser = { id: string; emailVerified: boolean };

/** Signing up is agreeing to the organiser terms, which the page says beside the button. */
export async function recordSignUp(prisma: PrismaService, user: SignedUpUser): Promise<void> {
  await prisma.user.update({
    where: { id: user.id },
    data: { termsVersion: ORGANISER_TERMS_VERSION, termsAcceptedAt: new Date() },
  });

  if (user.emailVerified) {
    await queueAccountEmail(prisma, USER_SIGNED_UP_TOPIC, { userId: user.id });
  }
}
