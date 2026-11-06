import type { PrismaClient } from '@ticketpulse/db';

import { SECOND_ORGANIZATION } from './shared.js';

/**
 * A second organisation the owner belongs to, with nothing in it. It gives the switcher something
 * to switch to, and it is the only place to see what a screen looks like with no data at all: an
 * empty Home, no events, no sales, a team of one, and Stripe not connected.
 *
 * Its membership is dated after the first one on purpose. The dashboard falls back to the earliest
 * membership when a session has no active organisation, so Riverside Events stays the one an
 * owner, and every browser test, lands in.
 */
export async function seedSecondOrganization(prisma: PrismaClient, ownerId: string) {
  const organization = await prisma.organization.upsert({
    where: { slug: SECOND_ORGANIZATION.slug },
    update: { brandColor: SECOND_ORGANIZATION.brandColor },
    create: SECOND_ORGANIZATION,
  });

  await prisma.member.upsert({
    where: { organizationId_userId: { organizationId: organization.id, userId: ownerId } },
    update: {},
    create: {
      organizationId: organization.id,
      userId: ownerId,
      role: 'owner',
      createdAt: new Date(Date.now() + 1_000),
    },
  });

  return organization;
}
