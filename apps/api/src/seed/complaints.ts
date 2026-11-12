import type { PrismaClient } from '@mela/db';

import { DAY_MS } from './orders.js';

const KATHMANDU_SLUG = 'dhun-nights-kathmandu-2027';
const ANSWER_DAYS = 15;

/** When a complaint came in, and the date its CHECK ties to that: 15 days on. */
function sentDaysAgo(days: number) {
  const createdAt = new Date(Date.now() - days * DAY_MS);

  return { createdAt, dueAt: new Date(createdAt.getTime() + ANSWER_DAYS * DAY_MS) };
}

/**
 * Three complaints to Mela (decision 501), so the console's queue has one of each: a new one in
 * Nepali about a Kathmandu order, nobody on it yet; one support answered that is now past its 15
 * days; and one resolved. Writes nothing once any complaint exists.
 */
export async function seedComplaints(prisma: PrismaClient): Promise<void> {
  if ((await prisma.complaint.count()) > 0) {
    return;
  }

  const support = await prisma.user.findUniqueOrThrow({ where: { email: 'support@mela.com' } });
  const order = await prisma.order.findFirst({
    where: { event: { slug: KATHMANDU_SLUG }, kind: 'SALE', status: 'PAID' },
    orderBy: { code: 'asc' },
  });
  const answered = sentDaysAgo(18);
  const resolved = sentDaysAgo(30);

  await prisma.complaint.create({
    data: {
      reference: 'CMP-K7N4TQ',
      name: 'Sita Gurung',
      email: 'sita.gurung@example.com',
      phone: '+9779812345678',
      orderCode: order?.code ?? null,
      organizationId: order?.organizationId ?? null,
      category: 'REFUND',
      message: 'कार्यक्रम सरेपछि मैले फिर्ता माग्दा आयोजकले जवाफ दिनुभएन। दुई हप्ता भइसक्यो।',
      language: 'ne',
      status: 'OPEN',
      ...sentDaysAgo(2),
    },
  });

  await prisma.complaint.create({
    data: {
      reference: 'CMP-R3WD8H',
      name: 'Daniel Price',
      email: 'daniel.price@example.com',
      category: 'PAYMENT',
      message:
        'My card shows two payments for one weekend pass. The second one has not gone away after a week.',
      status: 'ANSWERED',
      assigneeId: support.id,
      assigneeName: support.name,
      ...answered,
      replies: {
        create: {
          authorId: support.id,
          authorName: support.name,
          body: 'Thanks, Daniel. We can see one payment on our side; the second looks like a hold your bank has not released. We have asked Stripe to confirm and will write again.',
          createdAt: new Date(answered.createdAt.getTime() + 3 * DAY_MS),
        },
      },
    },
  });

  await prisma.complaint.create({
    data: {
      reference: 'CMP-M9PX2F',
      name: 'Priya Shah',
      email: 'priya.shah@example.com',
      category: 'TICKETS',
      message: 'My tickets never arrived by email, and the spam folder is empty.',
      status: 'RESOLVED',
      assigneeId: support.id,
      assigneeName: support.name,
      ...resolved,
      resolvedAt: new Date(resolved.createdAt.getTime() + DAY_MS),
      replies: {
        create: {
          authorId: support.id,
          authorName: support.name,
          body: 'The address on the order had a typo. We have corrected it and sent the tickets again.',
          createdAt: new Date(resolved.createdAt.getTime() + DAY_MS),
        },
      },
    },
  });
}
