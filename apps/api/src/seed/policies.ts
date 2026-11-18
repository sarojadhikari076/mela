import { ORGANISER_TERMS_VERSION, type TrustLevel } from '@mela/contracts';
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
  // Approved, so it may text its families; Sagun is new and waits for staff (decision 738).
  { slug: 'utsav-party-palace', trustLevel: 'STANDARD' },
];

/**
 * Every seeded organisation and account runs under the organiser terms in force, so no demo opens
 * on the "accept the new terms" banner (decision 762). Each organisation's owner accepted them.
 */
export async function seedTermsAccepted(prisma: PrismaClient): Promise<void> {
  const now = new Date();
  const unaccepted = await prisma.organization.findMany({
    where: { termsVersion: null },
    select: { id: true, members: { where: { role: 'owner' }, select: { userId: true }, take: 1 } },
  });

  for (const { id, members } of unaccepted) {
    await prisma.organization.update({
      where: { id },
      data: {
        termsVersion: ORGANISER_TERMS_VERSION,
        termsAcceptedAt: now,
        termsAcceptedById: members[0]?.userId ?? null,
      },
    });
  }

  await prisma.user.updateMany({
    where: { termsVersion: null },
    data: { termsVersion: ORGANISER_TERMS_VERSION, termsAcceptedAt: now },
  });
}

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

/**
 * A notice that has already ended, so the console's Notices page has history to show (decision
 * 500). One still showing would put a banner on every browser test's dashboard.
 */
export async function seedAnnouncements(prisma: PrismaClient): Promise<void> {
  if ((await prisma.platformAnnouncement.count()) > 0) {
    return;
  }

  const admin = await prisma.user.findUniqueOrThrow({ where: { email: 'admin@mela.com' } });

  await prisma.platformAnnouncement.create({
    data: {
      titleEn: 'Payouts a day late',
      bodyEn: 'The bank holiday on Monday moves this week’s payouts to Tuesday.',
      titleNe: 'भुक्तानी एक दिन ढिला',
      bodyNe: 'सोमबारको बिदाले यस हप्ताको भुक्तानी मङ्गलबार सार्छ।',
      severity: 'INFO',
      audience: 'EVERYONE',
      startsAt: new Date(Date.now() - 10 * DAY_MS),
      endsAt: new Date(Date.now() - 7 * DAY_MS),
      createdById: admin.id,
      createdByName: admin.name,
    },
  });
}
