import { ORGANISER_TERMS_VERSION } from '@mela/contracts';
import type { BetterAuthOptions } from 'better-auth';
import { symmetricEncrypt } from 'better-auth/crypto';
import { emailOTP } from 'better-auth/plugins';

import type { EnvService } from '#core/config/env.service.js';
import type { PrismaService } from '#core/database/prisma.service.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';

import { queueAccountEmail, USER_SIGNED_UP_TOPIC } from './account-outbox.js';
import { queueSignInCode } from './sign-in-codes.js';

export const EMAIL_CODE_REQUESTED_TOPIC = 'email_code.requested';

/** Long enough to switch to the inbox and back, short enough to be little use later. */
export const EMAIL_CODE_MINUTES = 10;

/** Better Auth's three, raised to five: a code is typed from another screen, so slips happen. */
const ALLOWED_ATTEMPTS = 5;

/**
 * The email-code routes that would let a code do more than confirm an address or sign a buyer in:
 * reset a password, or change an address. Closed, so a code from the inbox is never a key to a
 * password (decision 761). Signing in by code opened for buyers alone (decision 1034): a team's
 * account, Mela's staff and anyone with two-step are refused once the code is proved.
 */
const CLOSED_EMAIL_CODE_PATHS: readonly string[] = [
  '/email-otp/request-password-reset',
  '/forget-password/email-otp',
  '/email-otp/reset-password',
  '/email-otp/check-verification-otp',
  '/email-otp/request-email-change',
  '/email-otp/change-email',
];

export const SEND_CODE_PATH = '/email-otp/send-verification-otp';

/** What a code may be asked for: confirming an address, or signing a buyer in. */
const OPEN_CODE_TYPES: readonly unknown[] = ['email-verification', 'sign-in'];

/** A closed route, or a code asked for anything else. */
export function isClosedEmailCodeRoute(path: string, body: unknown): boolean {
  if (CLOSED_EMAIL_CODE_PATHS.includes(path)) {
    return true;
  }

  return (
    path === SEND_CODE_PATH && !OPEN_CODE_TYPES.includes((body as { type?: unknown } | null)?.type)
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

/**
 * Codes by email: one confirms a new account's address (decision 761), another signs a buyer in,
 * making their account if it's new (decision 1034). Kept hashed, so a copy of the database holds
 * none that work.
 */
export function emailCodes(prisma: PrismaService, env: EnvService) {
  const secret = env.get('BETTER_AUTH_SECRET');

  return emailOTP({
    overrideDefaultEmailVerification: true,
    otpLength: 6,
    expiresIn: EMAIL_CODE_MINUTES * 60,
    allowedAttempts: ALLOWED_ATTEMPTS,
    storeOTP: 'hashed',
    sendVerificationOTP: ({ email, otp, type }, context) =>
      type === 'sign-in'
        ? queueSignInCode(prisma, secret, { email }, otp, context?.headers)
        : queueEmailCode(prisma, secret, { email, otp }),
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
