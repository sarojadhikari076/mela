import type { TrustLevel } from '@mela/contracts';
import type { PrismaClient } from '@mela/db';

import { DAY_MS } from './orders.js';

/**
 * Each seeded organisation's terms with Mela (decision 491), so the console's Policy panel has one
 * of each to look at. Lantern Rooms and Midnight Collective have no row, which is `NEW`, as every
 * organisation made from now on starts. Riverside Events is trusted, with an advance limit.
 */
const POLICIES: readonly {
  slug: string;
  trustLevel: TrustLevel;
  advanceLimits?: Record<string, number>;
  limitOverrides?: Record<string, number>;
}[] = [
  { slug: 'riverside-events', trustLevel: 'TRUSTED', advanceLimits: { GBP: 500_000 } },
  // A festival circuit that runs more at once than the standard limit allows (decision 496).
  { slug: 'harbour-sound', trustLevel: 'STANDARD', limitOverrides: { eventsLive: 150 } },
  { slug: 'saptarangi-events', trustLevel: 'STANDARD' },
  { slug: 'dhun-live', trustLevel: 'STANDARD' },
];

/**
 * A negotiated fee in force, on an organisation whose prices no browser test reads: 1.2% + 30p,
 * capped at £4, for Harbour Sound's first season.
 */
const OVERRIDE = {
  slug: 'harbour-sound',
  currency: 'GBP',
  percentBp: 120,
  fixedMinor: 30,
  capMinor: 400,
  reason: 'Early adopter rate for the first season, agreed on the onboarding call.',
};

/** Safe to repeat: a policy or an override staff have touched is left as it is. */
export async function seedPolicies(prisma: PrismaClient): Promise<void> {
  const admin = await prisma.user.findUniqueOrThrow({ where: { email: 'admin@mela.com' } });

  for (const { slug, trustLevel, advanceLimits = {}, limitOverrides = {} } of POLICIES) {
    const organization = await prisma.organization.findUnique({ where: { slug } });

    if (organization) {
      await prisma.organizationPolicy.upsert({
        where: { organizationId: organization.id },
        update: {},
        create: { organizationId: organization.id, trustLevel, advanceLimits, limitOverrides },
      });
    }
  }

  const harbour = await prisma.organization.findUnique({ where: { slug: OVERRIDE.slug } });
  const overrides = harbour
    ? await prisma.organizationFeeOverride.count({ where: { organizationId: harbour.id } })
    : 0;

  if (harbour && overrides === 0) {
    const { currency, percentBp, fixedMinor, capMinor, reason } = OVERRIDE;

    await prisma.organizationFeeOverride.create({
      data: {
        currency,
        percentBp,
        fixedMinor,
        capMinor,
        reason,
        organizationId: harbour.id,
        validFrom: new Date(Date.now() - 30 * DAY_MS),
        createdById: admin.id,
        createdByName: admin.name,
      },
    });
  }
}
