import type { PrismaClient } from '@mela/db';

const KATHMANDU_SLUG = 'dhun-nights-kathmandu-2027';
/** An invented Ncell number. */
const SMS_BUYER_PHONE = '+9779812345678';
/** What one SMS segment costs the organiser in paisa (`messagePriceFor('NPR', 'SMS')`). */
const SMS_SEGMENT_MINOR = 200;

/**
 * Tickets by SMS on the Kathmandu event (decisions 447 and 448): the event offers SMS beside email,
 * and one of its buyers chose SMS, proved their number and gave no email, so the order screen, its
 * timeline and the event's SMS charges can all be seen.
 *
 * Runs on its own, after `seedKathmandu`, so a database seeded before SMS existed gets it too. It
 * writes nothing once the event has a message, so an organiser who turns SMS off keeps it off.
 */
export async function seedTicketsBySms(prisma: PrismaClient) {
  const event = await prisma.event.findUnique({ where: { slug: KATHMANDU_SLUG } });

  if (!event || (await prisma.message.count({ where: { eventId: event.id } })) > 0) {
    return;
  }

  const order = await prisma.order.findFirst({
    where: { eventId: event.id, kind: 'SALE', status: 'PAID' },
    orderBy: { code: 'asc' },
  });

  await prisma.event.update({
    where: { id: event.id },
    data: { ticketChannels: ['EMAIL', 'SMS'] },
  });

  if (!order) {
    return;
  }

  const proved = new Date(order.paidAt.getTime() - 60_000);
  const shared = { organizationId: order.organizationId, eventId: event.id, currency: 'NPR' };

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
      },
    }),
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
          chargeMinor: SMS_SEGMENT_MINOR,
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
          chargeMinor: SMS_SEGMENT_MINOR,
          provider: 'MAILPIT',
          createdAt: order.paidAt,
          sentAt: order.paidAt,
        },
      ],
    }),
  ]);
}
