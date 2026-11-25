import type { Prisma } from '@mela/db';

/**
 * A function the number hosts is the family's own plan, so it goes whole, with its ceremonies and
 * co-hosts; the number's place on others' functions goes with it (ADR 0013). Nothing for an
 * address, which no member row carries.
 */
export async function eraseOccasions(
  transaction: Prisma.TransactionClient,
  members: Prisma.OccasionMemberWhereInput | null,
  phone: string | null,
): Promise<void> {
  if (!members || phone === null) {
    return;
  }

  await transaction.occasion.deleteMany({
    where: { members: { some: { ...members, role: 'HOST' } } },
  });
  // Its place on every other function too, a palace booking's mirror included (decision 1113).
  await transaction.occasionMember.deleteMany({ where: { phone } });
}
