import type { PrismaClient } from '@mela/db';

/**
 * The family pack's seed (doc 22, P2a): the people Utsav's families trust with their pages, so
 * the family's page is seen with delegates, with one, and with none. The Shresthas' son sees the
 * money and their aunt only the function; a cousin they removed stays as their history. The Karkis
 * trust one person; every other family no one. Invented people and numbers, like the families.
 */
type SeedDelegate = {
  name: string;
  phone: string;
  permissions: 'MONEY'[];
  /** Days before seeding the host removed them, if they did. */
  removedDaysAgo?: number;
};

const DELEGATES: Readonly<Record<string, readonly SeedDelegate[]>> = {
  'Shrestha family': [
    { name: 'Anish Shrestha', phone: '+9779841000011', permissions: ['MONEY'] },
    { name: 'Sunita Shrestha', phone: '+9779851000012', permissions: [] },
    { name: 'Ramesh Shrestha', phone: '+9779861000013', permissions: [], removedDaysAgo: 2 },
  ],
  'Karki family': [{ name: 'Bikash Karki', phone: '+9779851000021', permissions: ['MONEY'] }],
};

const DAY_MS = 86_400_000;

/** Safe to repeat: a booking that already has delegates is left as it is. */
export async function seedPalaceFamily(
  prisma: PrismaClient,
  organizationId: string,
): Promise<void> {
  const now = Date.now();

  for (const [familyName, delegates] of Object.entries(DELEGATES)) {
    const booking = await prisma.booking.findFirst({
      where: { organizationId, familyName, status: 'CONFIRMED' },
      select: { id: true },
    });

    if (
      !booking ||
      (await prisma.bookingDelegate.count({ where: { bookingId: booking.id } })) > 0
    ) {
      continue;
    }

    for (const [index, delegate] of delegates.entries()) {
      // A minute apart, so the page lists them in the order the host added them.
      const createdAt = new Date(now - 5 * DAY_MS + index * 60_000);

      await prisma.bookingDelegate.create({
        data: {
          organizationId,
          bookingId: booking.id,
          name: delegate.name,
          phone: delegate.phone,
          permissions: delegate.permissions,
          createdAt,
          removedAt:
            delegate.removedDaysAgo === undefined
              ? null
              : new Date(now - delegate.removedDaysAgo * DAY_MS),
        },
      });
    }
  }
}
