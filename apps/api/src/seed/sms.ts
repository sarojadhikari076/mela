import type { PrismaClient } from '@mela/db';
import { messageFeeFor } from '@mela/pricing';

const KATHMANDU_SLUG = 'dhun-nights-kathmandu-2027';
/** An invented Ncell number. */
const SMS_BUYER_PHONE = '+9779812345678';

/**
 * Tickets by SMS on the Kathmandu event (decisions 448 and 453): one buyer chose SMS, proved their
 * number, gave no email and paid Rs 10 for the text, so the order screen, its receipt line and its
 * timeline can all be seen.
 *
 * Runs on its own, after `seedKathmandu`, so a database seeded before SMS existed gets it too, and
 * one seeded when organisers paid for SMS (decision 447) has its order brought up to date. It writes
 * nothing once an order on the event has paid for SMS.
 */
export async function seedTicketsBySms(prisma: PrismaClient) {
  const event = await prisma.event.findUnique({ where: { slug: KATHMANDU_SLUG } });
  const fee = messageFeeFor('NPR', 'SMS', 'HOME') ?? 0;

  if (
    !event ||
    (await prisma.order.count({ where: { eventId: event.id, messageFeeMinor: { gt: 0 } } })) > 0
  ) {
    return;
  }

  // A paid one, because SMS is only offered on an order with something to pay.
  const order = await prisma.order.findFirst({
    where: { eventId: event.id, kind: 'SALE', status: 'PAID', totalMinor: { gt: 0 } },
    orderBy: { code: 'asc' },
  });

  if (!order) {
    return;
  }

  const proved = new Date(order.paidAt.getTime() - 60_000);
  const wasTexted = (await prisma.message.count({ where: { orderId: order.id } })) > 0;
  const shared = { organizationId: order.organizationId, eventId: event.id };

  await prisma.$transaction([
    prisma.order.update({
      where: { id: order.id },
      data: {
        email: '',
        phone: SMS_BUYER_PHONE,
        phoneChannel: 'SMS',
        phoneVerifiedAt: proved,
        sendEmail: false,
        emailSentAt: null,
        // The buyer paid for the text, and it is Mela's, so the organiser's share is unchanged.
        messageFeeMinor: fee,
        totalMinor: order.totalMinor + fee,
        platformFeeMinor: order.platformFeeMinor + fee,
      },
    }),
    ...(wasTexted
      ? []
      : [
          prisma.orderEvent.deleteMany({ where: { orderId: order.id, type: 'TICKETS_EMAILED' } }),
          prisma.orderEvent.create({
            data: {
              organizationId: order.organizationId,
              orderId: order.id,
              type: 'TICKETS_TEXTED',
              actorName: 'Mela',
              data: { to: SMS_BUYER_PHONE },
              occurredAt: order.paidAt,
            },
          }),
          prisma.message.createMany({
            data: [
              {
                ...shared,
                checkoutId: order.checkoutId,
                channel: 'SMS',
                purpose: 'CODE',
                status: 'SENT',
                segments: 1,
                provider: 'MAILPIT',
                createdAt: proved,
                sentAt: proved,
              },
              {
                ...shared,
                orderId: order.id,
                channel: 'SMS',
                purpose: 'TICKETS',
                status: 'SENT',
                segments: 1,
                provider: 'MAILPIT',
                createdAt: order.paidAt,
                sentAt: order.paidAt,
              },
            ],
          }),
        ]),
  ]);
}
