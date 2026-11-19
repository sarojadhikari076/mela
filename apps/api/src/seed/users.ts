import { randomUUID } from 'node:crypto';

import { INVITATION_VALID_DAYS } from '@mela/contracts';
import type { PrismaClient } from '@mela/db';

type SeedUserArgs = { name: string; email: string };

export async function seedUser(
  prisma: PrismaClient,
  { name, email }: SeedUserArgs,
  password: string,
): Promise<string> {
  const { id } = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { name, email, emailVerified: true },
  });

  const existing = await prisma.account.findFirst({
    where: { userId: id, providerId: 'credential' },
  });

  if (existing) {
    await prisma.account.update({ where: { id: existing.id }, data: { password } });
  } else {
    await prisma.account.create({
      data: { userId: id, accountId: id, providerId: 'credential', password },
    });
  }

  return id;
}

const INVITATION_LIFETIME_MS = INVITATION_VALID_DAYS * 24 * 60 * 60 * 1_000;

/** Shows the Team page's pending list. Nobody can use it, because its link was never sent. */
export async function seedInvitation(
  prisma: PrismaClient,
  organizationId: string,
  inviterId: string,
) {
  const email = 'new.steward@example.com';

  if (await prisma.invitation.findFirst({ where: { organizationId, email } })) {
    return;
  }

  await prisma.invitation.create({
    data: {
      organizationId,
      inviterId,
      email,
      role: 'door_staff',
      tokenNonce: randomUUID(),
      emailSentAt: new Date(),
      expiresAt: new Date(Date.now() + INVITATION_LIFETIME_MS),
    },
  });
}

/**
 * Finance reads payouts in Finance rather than by email, so Account › Notifications shows a
 * switch turned off (decision 846). Nobody's start page is set: every browser test expects
 * signing in to land on Home. A second run leaves a choice made on screen alone.
 */
export async function seedPreferences(prisma: PrismaClient): Promise<void> {
  const finance = await prisma.user.findUnique({ where: { email: 'finance@mela.com' } });

  if (finance) {
    await prisma.userPreference.upsert({
      where: { userId: finance.id },
      update: {},
      create: { userId: finance.id, emailsOff: ['PAYOUT_SENT'] },
    });
  }
}
