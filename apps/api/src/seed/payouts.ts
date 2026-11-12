import type { PrismaClient } from '@mela/db';

import { entryForPayout } from '../modules/payouts/domain/ledger-entries.js';

const RUPEE_ORGANISER_SLUG = 'dhun-live';
const OVER_EVENT_SLUG = 'dhun-nights-pokhara-dashain-2026';
const HOUR_MS = 3_600_000;
/** Payouts go in whole thousands of rupees here, as an owner would ask. */
const ROUND_TO_MINOR = 100_000n;

const rounded = (minor: bigint, percent: bigint) =>
  ((minor * percent) / 100n / ROUND_TO_MINOR) * ROUND_TO_MINOR;

/**
 * Decision 466: Dhun Live was paid once for its Dashain gig in Pokhara, and has asked for more,
 * so the console's queue has one to approve and the Payouts page a history. Dhun Live then
 * changed its bank account (`organizer-checks.ts`), so that payout waits for the check first.
 * Safe to repeat: once Dhun Live has a payout, whatever happened to it on screen is left alone.
 */
export async function seedPayouts(prisma: PrismaClient) {
  const organization = await prisma.organization.findUnique({
    where: { slug: RUPEE_ORGANISER_SLUG },
  });
  const check =
    organization &&
    (await prisma.organizerVerification.findUnique({
      where: { organizationId: organization.id },
    }));

  if (
    !organization ||
    !check?.accountNumberSealed ||
    (await prisma.payout.count({ where: { organizationId: organization.id } })) > 0
  ) {
    return;
  }

  const { _sum: proceeds } = await prisma.ledgerEntry.aggregate({
    where: {
      organizationId: organization.id,
      kind: 'SALE_PROCEEDS',
      order: { event: { slug: OVER_EVENT_SLUG } },
    },
    _sum: { amountMinor: true },
  });
  const earned = proceeds.amountMinor ?? 0n;

  if (earned === 0n) {
    return;
  }

  const account = {
    organizationId: organization.id,
    currency: 'NPR',
    bankName: check.bankName,
    bankBranch: check.bankBranch,
    accountName: check.accountName,
    accountNumberSealed: check.accountNumberSealed,
    accountNumberLast4: check.accountNumberLast4,
    requestedByName: 'Pemba Lama',
  };
  // A week after the gig, once its hold was over, and paid the next morning.
  const askedAt = new Date('2026-10-26T04:30:00.000Z');
  const paid = await prisma.payout.create({
    data: {
      ...account,
      amountMinor: rounded(earned, 60n),
      status: 'PAID',
      requestedAt: askedAt,
      approvedByName: 'Admin',
      approvedAt: new Date('2026-10-26T09:00:00.000Z'),
      sentAt: new Date('2026-10-26T10:15:00.000Z'),
      paidAt: new Date('2026-10-27T06:00:00.000Z'),
      bankReference: 'NABIL-2026-104233',
    },
  });
  const waitingAt = new Date(Date.now() - 50 * HOUR_MS);
  const waiting = await prisma.payout.create({
    data: { ...account, amountMinor: rounded(earned, 20n), requestedAt: waitingAt },
  });

  await prisma.ledgerEntry.createMany({
    data: [entryForPayout(paid, askedAt), entryForPayout(waiting, waitingAt)],
    skipDuplicates: true,
  });
}
