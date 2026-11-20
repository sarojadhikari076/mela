import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import type { GiftContent, GivenContent } from '../domain/ledger.js';
import { GiftsRepository } from '../infrastructure/gifts.repository.js';

import { GiftSeal } from './gift-seal.js';

/** A gift as the family's copy of its data lists it. */
export type ExportedGift = Omit<GiftContent, 'writer'> & {
  bookingId: string;
  writtenAt: string;
  struck: boolean;
};

export type ExportedGivenGift = GivenContent & { givenOn: string };

/**
 * What the privacy module reaches of the ledger (decision 957), through `gifts` rather than its
 * tables: the gifts of the bookings a family proved its number on, and what that number noted it
 * gave, for the family's copy of its data and for its erasure, which deletes them outright. The
 * venue is no party to the ledger, so nothing of it is kept.
 */
@Injectable()
export class GiftsPrivacy {
  constructor(
    private readonly gifts: GiftsRepository,
    private readonly seal: GiftSeal,
  ) {}

  async exportFor(
    bookingIds: readonly string[],
    phone: string | null,
  ): Promise<{ received: ExportedGift[]; given: ExportedGivenGift[] }> {
    const [received, given] = await Promise.all([
      this.gifts.everyOfBookings(bookingIds),
      phone === null ? Promise.resolve([]) : this.gifts.givenOf(phone),
    ]);

    return {
      received: received.map((row) => {
        const { giver, method, amountMinor, note } = this.seal.openGift(
          row.sealed,
          row.bookingId,
          row.clientKey,
        );

        return {
          bookingId: row.bookingId,
          giver,
          method,
          amountMinor,
          note,
          writtenAt: row.writtenAt.toISOString(),
          struck: row.struckAt !== null,
        };
      }),
      given:
        phone === null
          ? []
          : given.map((row) => ({
              ...this.seal.openGiven(row.sealed, phone),
              givenOn: row.givenOn.toISOString().slice(0, 10),
            })),
    };
  }

  /** In the erasure's own transaction, so a family is erased whole or not at all. */
  eraseFor(
    transaction: Prisma.TransactionClient,
    bookingIds: readonly string[],
    phone: string | null,
  ): Promise<number> {
    return this.gifts.erase(transaction, bookingIds, phone);
  }
}
