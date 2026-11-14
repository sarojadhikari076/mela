import type { Prisma } from '@mela/db';
import { Logger } from '@nestjs/common';

import type { PrismaService } from '#core/database/prisma.service.js';
import { reportProblem } from '#core/errors/report-problem.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';

export const USER_SIGNED_UP_TOPIC = 'user.signed_up';
export const TWO_FACTOR_CHANGED_TOPIC = 'user.two_factor_changed';
export const SIGN_IN_METHOD_CHANGED_TOPIC = 'user.sign_in_method_changed';

/** The routes where Better Auth turns two-step verification on or off. */
export const TWO_FACTOR_PATHS: readonly string[] = [
  '/two-factor/enable',
  '/two-factor/verify-totp',
  '/two-factor/disable',
];

/** Providers that sign people in, as opposed to `credential`, which is a password. */
export const SOCIAL_PROVIDERS = ['google', 'apple'] as const;

const logger = new Logger('AccountEmails');

/**
 * Better Auth calls these after its own write commits, so the change has happened whatever the
 * email does. A failure here is logged and swallowed, because a missing notice mustn't turn a
 * sign-up or a sign-in into an error.
 */
export async function queueAccountEmail(
  prisma: PrismaService,
  topic: string,
  payload: Prisma.InputJsonObject,
): Promise<void> {
  try {
    await prisma.$transaction((transaction) => writeOutboxEvent(transaction, topic, payload));
  } catch (error) {
    reportProblem(logger, { err: error, topic }, 'Could not queue an account email');
  }
}
