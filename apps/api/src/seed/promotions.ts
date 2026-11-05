import type { PrismaClient } from '@ticketpulse/db';

import { seededCode } from './orders.js';

/** One code with history, and one for every ticket. `used` is set directly, as pools' `sold` is. */
async function seedPromoBatch(prisma: PrismaClient, organizationId: string, eventId: string) {
  if ((await prisma.promoCode.count({ where: { eventId, batchName: 'Street team' } })) > 0) {
    return;
  }

  await prisma.promoCode.createMany({
    data: Array.from({ length: 12 }, (_, index) => ({
      organizationId,
      eventId,
      code: `STREET-${seededCode(index, 8, 7)}`,
      discountType: 'PERCENT' as const,
      value: 2000,
      currency: 'GBP',
      maxUses: 1,
      batchName: 'Street team',
    })),
  });
}

export async function seedPromoCodes(prisma: PrismaClient, organizationId: string) {
  const { id: eventId } = await prisma.event.findUniqueOrThrow({
    where: { slug: 'riverside-festival-2027' },
  });
  const codes = [
    {
      code: 'FRIENDS10',
      discountType: 'PERCENT',
      value: 1000,
      maxUses: 200,
      maxPerCustomer: 1,
      used: 14,
    },
    {
      code: 'LOCALS5',
      discountType: 'FIXED',
      value: 500,
      maxUses: null,
      maxPerCustomer: 2,
      used: 0,
    },
  ] as const;

  for (const code of codes) {
    await prisma.promoCode.upsert({
      where: { eventId_code: { eventId, code: code.code } },
      update: {},
      create: { ...code, currency: 'GBP', eventId, organizationId },
    });
  }

  await seedPromoBatch(prisma, organizationId, eventId);
}
