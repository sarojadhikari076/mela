import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { AbroadPrivacy } from '../../abroad/index.js';
import { GiftsPrivacy } from '../../gifts/index.js';

/** What erasing the family pack did: gifts deleted, and images to take down after commit. */
export type FamilyPackErased = { gifts: number; images: string[] };

/**
 * The family pack's part of a palace family's erasure, through each module's own port: the sagun
 * ledger of the bookings erased and the number's own book of what it gave (decision 957), and
 * their pages from abroad with their blessings (decision 965). It runs first, in the erasure's
 * transaction, while the bookings still carry the number that finds them.
 */
@Injectable()
export class FamilyPackErasure {
  constructor(
    private readonly gifts: GiftsPrivacy,
    private readonly abroad: AbroadPrivacy,
  ) {}

  async erase(
    transaction: Prisma.TransactionClient,
    bookings: Prisma.BookingWhereInput | null,
    phone: string | null,
  ): Promise<FamilyPackErased> {
    const bookingIds =
      bookings === null
        ? []
        : (await transaction.booking.findMany({ where: bookings, select: { id: true } })).map(
            ({ id }) => id,
          );

    return {
      gifts: await this.gifts.eraseFor(transaction, bookingIds, phone),
      images: await this.abroad.eraseFor(transaction, bookingIds),
    };
  }

  /** Once the rows are gone for good: a family's own QR images, which only those rows named. */
  takeDown(images: readonly string[]): Promise<void> {
    return this.abroad.takeDown(images);
  }
}
