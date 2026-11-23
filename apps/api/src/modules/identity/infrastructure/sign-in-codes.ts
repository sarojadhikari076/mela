import {
  DEFAULT_LANGUAGE,
  SMS_COUNTRY_CODES,
  languageOf,
  type Language,
  type SmsCountry,
} from '@mela/contracts';
import { APIError } from 'better-auth/api';
import { symmetricEncrypt } from 'better-auth/crypto';
import { phoneNumber } from 'better-auth/plugins';

import type { EnvService } from '#core/config/env.service.js';
import type { PrismaService } from '#core/database/prisma.service.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { toTextableNumber } from '#core/sms/phone-numbers.js';

import { cookieLanguage } from './sign-up-language.js';

export const SIGN_IN_CODE_REQUESTED_TOPIC = 'sign_in_code.requested';

/** As long as an address's confirming code: enough to switch apps and back. */
export const SIGN_IN_CODE_MINUTES = 10;

/** As an emailed code allows: a code is read on one screen and typed on another. */
const ALLOWED_ATTEMPTS = 5;

const SEND_PHONE_CODE_PATH = '/phone-number/send-otp';
const VERIFY_PHONE_CODE_PATH = '/phone-number/verify';

/** The two routes where a code, rather than a password, starts a session (decision 1034). */
export const CODE_SIGN_IN_PATHS: readonly string[] = ['/sign-in/email-otp', VERIFY_PHONE_CODE_PATH];

/**
 * The phone-number plugin's routes that would let a texted code set, reset or skip a password.
 * Mela's accounts made by a mobile have none, and a team member's password stays theirs alone.
 */
const CLOSED_PHONE_PATHS: readonly string[] = [
  '/sign-in/phone-number',
  '/phone-number/request-password-reset',
  '/phone-number/reset-password',
];

/**
 * The address an account made by a mobile is given, since Better Auth needs one: `.invalid` is
 * reserved (RFC 2606), so nothing is ever delivered to it, and it is never confirmed, so it reaches
 * no orders. Erased buyers' addresses end the same way (decision 319).
 */
export function placeholderEmail(phone: string): string {
  return `${phone.replace(/^\+/, '')}@phone.invalid`;
}

export function isPlaceholderEmail(email: unknown): boolean {
  return typeof email === 'string' && /\.invalid$/i.test(email.trim());
}

type Body = Record<string, unknown> | null | undefined;

/** A closed phone route, or a code asked to move a mobile onto the signed-in account. */
export function isClosedPhoneRoute(path: string, body: Body): boolean {
  return (
    CLOSED_PHONE_PATHS.includes(path) ||
    (path === VERIFY_PHONE_CODE_PATH && body?.updatePhoneNumber === true)
  );
}

const unprocessable = (message: string) =>
  new APIError('UNPROCESSABLE_ENTITY', { code: 'VALIDATION_FAILED', message });

/**
 * A phone route's body with its number as Mela texts it (`+9779841000001`), read in the country
 * its field was set to, as checkout reads one; or a refusal for anything but a mobile in a country
 * Mela texts, so a code can never be sent to a landline, a premium number or a country it can't
 * price (decision 454). Null for any other route.
 */
export function phoneBodyOf(path: string, body: Body): Record<string, unknown> | null {
  if (path !== SEND_PHONE_CODE_PATH && path !== VERIFY_PHONE_CODE_PATH) {
    return null;
  }

  const { phoneNumber: typed, country, ...rest } = body ?? {};
  const field = (SMS_COUNTRY_CODES as readonly unknown[]).includes(country)
    ? (country as SmsCountry)
    : 'NP';
  const phone = typeof typed === 'string' ? toTextableNumber(typed, field) : null;

  if (phone === null) {
    throw unprocessable('Enter a mobile number Mela can text');
  }

  return { ...rest, phoneNumber: phone };
}

/** Where an email code is asked for, and where one signs in. */
const EMAIL_CODE_PATHS: readonly string[] = [
  '/email-otp/send-verification-otp',
  '/sign-in/email-otp',
];

/** A code asked for, or typed, for an address that stands in for a mobile or an erased buyer. */
export function isPlaceholderSignIn(path: string, body: Body): boolean {
  return EMAIL_CODE_PATHS.includes(path) && isPlaceholderEmail(body?.email);
}

/**
 * The language a code is sent in: the page's language cookie, else the app's `Accept-Language`,
 * else English (decision 442).
 */
export function requestLanguage(headers: Headers | undefined): Language {
  const preferred = headers?.get('accept-language')?.split(',')[0]?.split('-')[0]?.trim();

  return (
    cookieLanguage(headers?.get('cookie')) ??
    (preferred ? languageOf(preferred) : null) ??
    DEFAULT_LANGUAGE
  );
}

type SignInContact = { email: string } | { phone: string };

/**
 * Queues a sign-in code for the worker, encrypted as an email-confirming code is, so the outbox
 * never holds one readable. The worker sends it within the address's or the number's limits.
 */
export async function queueSignInCode(
  prisma: PrismaService,
  secret: string,
  contact: SignInContact,
  code: string,
  headers: Headers | undefined,
): Promise<void> {
  const encryptedCode = await symmetricEncrypt({ key: secret, data: code });

  await prisma.$transaction((transaction) =>
    writeOutboxEvent(transaction, SIGN_IN_CODE_REQUESTED_TOPIC, {
      ...contact,
      encryptedCode,
      language: requestLanguage(headers),
    }),
  );
}

/**
 * Whether a code may sign this account in: one on no team, with no Mela role and no two-step.
 * Everyone else signs in with their password and second factor, which a code from an inbox or a
 * phone must never stand in for (decisions 247 and 761). Asked once the code is proved, so the
 * refusal tells nobody without the code whose account it is.
 */
export async function mayUseCode(prisma: PrismaService, userId: string): Promise<boolean> {
  const [user, memberships] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { twoFactorEnabled: true, platformRole: true },
    }),
    prisma.member.count({ where: { userId } }),
  ]);

  return user !== null && !user.twoFactorEnabled && user.platformRole === null && memberships === 0;
}

export const signInWithPassword = () =>
  new APIError('FORBIDDEN', {
    code: 'SIGN_IN_WITH_PASSWORD',
    message: 'This account signs in with its password.',
  });

/**
 * Signing in, or up, by a code texted to a mobile (decision 1034), through Better Auth's own
 * phone-number plugin. An account it makes has no password and a placeholder address; the mobile
 * reaches what it proved at checkout, as a proved contact does (decision 1033).
 */
export function textedCodes(prisma: PrismaService, env: EnvService) {
  return phoneNumber({
    otpLength: 6,
    expiresIn: SIGN_IN_CODE_MINUTES * 60,
    allowedAttempts: ALLOWED_ATTEMPTS,
    // `phoneBodyOf` has already written the number as Mela texts it.
    phoneNumberValidator: (phone) => phone.startsWith('+'),
    sendOTP: ({ phoneNumber: phone, code }, context) =>
      queueSignInCode(prisma, env.get('BETTER_AUTH_SECRET'), { phone }, code, context?.headers),
    signUpOnVerification: { getTempEmail: placeholderEmail, getTempName: () => '' },
  });
}
