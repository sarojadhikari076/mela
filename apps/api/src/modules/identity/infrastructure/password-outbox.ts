import { symmetricEncrypt } from 'better-auth/crypto';

import type { PrismaService } from '../../../core/database/prisma.service.js';
import { writeOutboxEvent } from '../../../core/outbox/outbox.js';

export const PASSWORD_RESET_REQUESTED_TOPIC = 'password_reset.requested';
export const PASSWORD_CHANGED_TOPIC = 'password.changed';

/** Better Auth's default, halved. Long enough to find the email, short enough to be little use later. */
export const RESET_LINK_MINUTES = 30;

type QueueResetEmailArgs = { userId: string; token: string };

/**
 * Better Auth stores only a hash of the token, so the outbox and Redis mustn't hold it readable
 * either. The worker decrypts it with the same secret to build the link.
 */
export async function queueResetEmail(
  prisma: PrismaService,
  secret: string,
  { userId, token }: QueueResetEmailArgs,
): Promise<void> {
  const encryptedToken = await symmetricEncrypt({ key: secret, data: token });

  await prisma.$transaction((transaction) =>
    writeOutboxEvent(transaction, PASSWORD_RESET_REQUESTED_TOPIC, { userId, encryptedToken }),
  );
}

export async function queuePasswordChanged(prisma: PrismaService, userId: string): Promise<void> {
  await prisma.$transaction((transaction) =>
    writeOutboxEvent(transaction, PASSWORD_CHANGED_TOPIC, { userId }),
  );
}
