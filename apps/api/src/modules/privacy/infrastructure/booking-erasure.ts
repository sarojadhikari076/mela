import type { Prisma } from '@mela/db';

import { scrubText } from '../domain/erasure.js';

import type { ErasureWrite, ScrubTerm } from './erasure-write.js';

/**
 * A palace family leaves their bookings (decision 801): the family's name, number and notes, and
 * the payers named on the schedule. Payments and receipts stay whole: they are the venue's money
 * and tax record, which the law has it keep, and the database lets them only be confirmed or
 * voided, never rewritten. How many bookings it changed.
 */
export async function eraseBookings(
  transaction: Prisma.TransactionClient,
  where: Prisma.BookingWhereInput | null,
  { pseudonym, terms }: ErasureWrite,
): Promise<number> {
  if (where === null) {
    return 0;
  }

  const bookings = await transaction.booking.findMany({
    where,
    select: {
      id: true,
      familyName: true,
      notes: true,
      payments: { select: { id: true, payer: true } },
      instalments: { select: { id: true, payer: true } },
    },
  });

  for (const booking of bookings) {
    const named: ScrubTerm[] = [
      [booking.familyName, pseudonym.name],
      ...booking.payments.map(({ payer }): ScrubTerm => [payer, pseudonym.name]),
      ...terms,
    ];

    await transaction.booking.update({
      where: { id: booking.id },
      data: {
        familyName: pseudonym.name,
        familyPhone: null,
        phoneVerifiedAt: null,
        notes: scrubText(booking.notes, named),
      },
    });

    for (const { id, payer } of booking.instalments) {
      await transaction.bookingInstalment.update({
        where: { id },
        data: { payer: scrubText(payer, named) },
      });
    }
  }

  return bookings.length;
}
