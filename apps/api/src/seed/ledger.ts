import type { PrismaClient } from '@mela/db';

import {
  entriesForPaidOrder,
  entryForCancelledOrder,
  type LedgerDraft,
} from '../modules/payouts/domain/ledger-entries.js';

const RUPEE_ORGANISER_SLUG = 'dhun-live';
/** Alternating, so both wallets' receipts can be seen on the Kathmandu event's orders. */
const WALLETS = ['ESEWA', 'KHALTI'] as const;

/**
 * Decision 463: what Mela owes Dhun Live for the rupees it collected, and what Dhun Live owes Mela
 * for its door sales, so the Payouts page has a balance, a hold and a statement to read.
 *
 * The seed writes orders directly, so they get their rows here, from the same rules the checkout
 * and the box office use. Runs after every seed that makes Dhun Live's orders, and is safe to
 * repeat: a row's `source_key` makes a second write of it change nothing.
 *
 * Its paid rupee orders say which wallet took them, as a real one would; seeded before this, they
 * named no provider and read as free (doc 20).
 */
export async function seedLedger(prisma: PrismaClient) {
  const organization = await prisma.organization.findUnique({
    where: { slug: RUPEE_ORGANISER_SLUG },
  });

  if (!organization) {
    return;
  }

  const unpaid = await prisma.order.findMany({
    where: {
      organizationId: organization.id,
      kind: 'SALE',
      totalMinor: { gt: 0 },
      paymentProvider: null,
    },
    orderBy: { code: 'asc' },
    select: { id: true, code: true },
  });

  for (const [index, { id, code }] of unpaid.entries()) {
    await prisma.order.update({
      where: { id },
      data: {
        paymentProvider: WALLETS[index % WALLETS.length],
        paymentReference: `seed-${code}`,
        paymentAccountId: null,
      },
    });
  }

  const orders = await prisma.order.findMany({ where: { organizationId: organization.id } });
  const drafts: LedgerDraft[] = orders.flatMap((order) => {
    const cancelled =
      order.status === 'CANCELLED'
        ? entryForCancelledOrder(order, order.cancelledAt ?? order.paidAt)
        : null;

    return [...entriesForPaidOrder(order), ...(cancelled ? [cancelled] : [])];
  });

  await prisma.ledgerEntry.createMany({ data: drafts, skipDuplicates: true });
}
