import type { PrismaService } from '#core/database/prisma.service.js';

type FamilyBookingArgs = { organizationId: string; phone: string; isProved: boolean };

/**
 * A palace family's enquiry for `phone`, proved or only typed, with one confirmed payment and its
 * receipt, written straight to the tables: the privacy tests need the rows, not the booking flow.
 */
export async function familyBooking(
  prisma: PrismaService,
  { organizationId, phone, isProved }: FamilyBookingArgs,
) {
  const { currency } = await prisma.organization.findUniqueOrThrow({
    where: { id: organizationId },
    select: { currency: true },
  });
  const booking = await prisma.booking.create({
    data: {
      organizationId,
      currency,
      status: 'ENQUIRY',
      source: 'CALL',
      occasion: 'WEDDING',
      familyName: 'Shrestha family',
      familyPhone: phone,
      notes: 'Shrestha family want the garden',
      phoneVerifiedAt: isProved ? new Date() : null,
    },
  });
  const cashier = { id: booking.id, name: 'Sita Cashier' };
  const payment = await prisma.bookingPayment.create({
    data: {
      organizationId,
      bookingId: booking.id,
      clientKey: booking.id,
      amountMinor: 5_000_000,
      currency: 'NPR',
      method: 'CASH',
      payer: 'Ram Shrestha',
      status: 'CONFIRMED',
      receivedById: cashier.id,
      receivedByName: cashier.name,
      confirmedById: cashier.id,
      confirmedByName: cashier.name,
      confirmedAt: new Date(),
    },
  });

  await prisma.receipt.create({
    data: {
      organizationId,
      bookingId: booking.id,
      paymentId: payment.id,
      fiscalYear: '2083/84',
      number: Math.floor(Math.random() * 1_000_000),
      amountMinor: payment.amountMinor,
      issuedAt: new Date(),
      facts: { receivedFrom: payment.payer, cashierName: cashier.name },
    },
  });

  return booking;
}
