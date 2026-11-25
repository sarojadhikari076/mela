import type { Prisma } from '@mela/db';

/**
 * A function the number hosts is the family's own plan, so it goes whole, with its ceremonies and
 * co-hosts; the number's place on others' functions goes with it (ADR 0013). Null for an address,
 * which no member row carries.
 */
export async function eraseOccasions(
  transaction: Prisma.TransactionClient,
  members: Prisma.OccasionMemberWhereInput | null,
): Promise<void> {
  if (!members) {
    return;
  }

  await transaction.occasion.deleteMany({
    where: { members: { some: { ...members, role: 'HOST' } } },
  });
  await transaction.occasionMember.deleteMany({ where: members });
}
