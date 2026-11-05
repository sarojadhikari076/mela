import type { PrismaClient } from '@ticketpulse/db';

import { TEST_SLUG_PREFIX } from './shared.js';

export async function removeTestData(prisma: PrismaClient): Promise<number> {
  const event = { slug: { startsWith: TEST_SLUG_PREFIX } };

  return prisma.$transaction(async (transaction) => {
    await transaction.scan.deleteMany({ where: { ticket: { event } } });
    await transaction.gate.deleteMany({ where: { event } });
    await transaction.eventStaff.deleteMany({ where: { event } });
    await transaction.issuedTicket.deleteMany({ where: { event } });
    await transaction.refund.deleteMany({ where: { order: { event } } });
    await transaction.orderEvent.deleteMany({ where: { order: { event } } });
    // Browser tests report on seeded events too, always with a summary starting "E2E".
    const testIssue = { OR: [{ event }, { summary: { startsWith: 'E2E ' } }] };

    await transaction.issueMessage.deleteMany({ where: { issue: testIssue } });
    await transaction.issue.updateMany({
      where: { OR: [testIssue, { related: testIssue }] },
      data: { relatedIssueId: null },
    });
    await transaction.issue.deleteMany({ where: testIssue });
    const events = await transaction.event.findMany({ where: event, select: { id: true } });

    await transaction.refundRun.deleteMany({
      where: { eventId: { in: events.map(({ id }) => id) } },
    });
    await transaction.orderAnswer.deleteMany({ where: { order: { event } } });
    await transaction.orderItem.deleteMany({ where: { order: { event } } });
    await transaction.order.deleteMany({ where: { event } });
    await transaction.guestImport.deleteMany({ where: { event } });
    await transaction.checkout.deleteMany({ where: { event } });
    await transaction.hold.deleteMany({ where: { pool: { event } } });
    await transaction.promoCode.deleteMany({ where: { event } });
    await transaction.optionGroup.deleteMany({ where: { event } });
    await transaction.ticketType.deleteMany({ where: { event } });
    await transaction.ticketCategory.deleteMany({ where: { event } });
    await transaction.event.updateMany({
      where: event,
      data: { coverImageId: null, logoImageId: null },
    });
    await transaction.media.deleteMany({ where: { event } });
    await transaction.inventoryPool.deleteMany({ where: { event } });

    return (await transaction.event.deleteMany({ where: event })).count;
  });
}
