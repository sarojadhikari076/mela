import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import {
  OccasionPrismaService,
  type OccasionTransaction,
} from '#core/occasion-scope/occasion-prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

/** A gift's row as the ledger opens it: the sealed value and what the database keeps plain. */
export type GiftRow = {
  id: string;
  bookingId: string;
  clientKey: string;
  writtenBy: string | null;
  sealed: string;
  writtenAt: Date;
  struckAt: Date | null;
};

export type GivenRow = { id: string; sealed: string; givenOn: Date };

const ROW = {
  id: true,
  bookingId: true,
  clientKey: true,
  writtenBy: true,
  sealed: true,
  writtenAt: true,
  struckAt: true,
} as const;

const GIVEN = { id: true, sealed: true, givenOn: true } as const;

export type NewGiftRow = {
  bookingId: string;
  clientKey: string;
  writtenBy: string | null;
  sealed: string;
  currency: string;
  writtenAt: Date;
};

export type NewGivenRow = { ownerPhone: string; sealed: string; currency: string; givenOn: Date };

/**
 * The sagun ledger's rows (P2d), owned by `gifts`. A function's gifts are read and written in its
 * own context by the occasion client, under the family's proof (decision 1119), still carrying the
 * venue's keys beside the function's until K1.8; the family's other functions and what it gave are
 * read across functions by the root client, as a number's bookings are found. No tenant client
 * reaches a gift, so no venue route can (rule 4).
 */
@Injectable()
export class GiftsRepository {
  constructor(
    private readonly occasion: OccasionPrismaService,
    private readonly root: PrismaService,
    private readonly tenant: TenantContext,
  ) {}

  /**
   * One function's writes at a time, so two tables sending at once can't pass the ledger's limit
   * or both write one key. The module's own advisory lock, keyed by the booking, as delegates have;
   * the key is the one the release before decision 1119 takes, so both hold it during a deploy.
   */
  async lock(transaction: OccasionTransaction, bookingId: string): Promise<void> {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`booking-gifts:${bookingId}`}, 0))`;
  }

  count(transaction: OccasionTransaction, bookingId: string): Promise<number> {
    return transaction.gift.count({ where: { bookingId } });
  }

  byKey(transaction: OccasionTransaction, bookingId: string, clientKey: string) {
    return transaction.gift.findFirst({
      where: { bookingId, clientKey },
      select: { id: true, writtenBy: true, struckAt: true },
    });
  }

  async add(transaction: OccasionTransaction, row: NewGiftRow): Promise<void> {
    await transaction.gift.create({
      data: { organizationId: this.tenant.organizationId, ...row },
    });
  }

  async strike(transaction: OccasionTransaction, id: string, now: Date): Promise<void> {
    await transaction.gift.updateMany({ where: { id, struckAt: null }, data: { struckAt: now } });
  }

  /** In the function's context: its every entry, struck ones too. */
  ofBooking(bookingId: string): Promise<GiftRow[]> {
    return this.occasion.client.gift.findMany({
      where: { bookingId },
      select: ROW,
      orderBy: [{ writtenAt: 'desc' }, { id: 'desc' }],
    });
  }

  /** Across functions: the live entries of the family's other functions, for its book. */
  liveOfBookings(bookingIds: readonly string[]): Promise<GiftRow[]> {
    if (bookingIds.length === 0) {
      return Promise.resolve([]);
    }

    return this.root.gift.findMany({
      where: { bookingId: { in: [...bookingIds] }, struckAt: null },
      select: ROW,
    });
  }

  /** What the host noted it gave, newest first. */
  givenOf(ownerPhone: string): Promise<GivenRow[]> {
    return this.root.givenGift.findMany({
      where: { ownerPhone },
      select: GIVEN,
      orderBy: [{ givenOn: 'desc' }, { id: 'desc' }],
    });
  }

  countGiven(ownerPhone: string): Promise<number> {
    return this.root.givenGift.count({ where: { ownerPhone } });
  }

  addGiven(row: NewGivenRow): Promise<GivenRow> {
    return this.root.givenGift.create({ data: row, select: GIVEN });
  }

  /** False when it isn't this number's, or is gone already. */
  async removeGiven(ownerPhone: string, id: string): Promise<boolean> {
    const { count } = await this.root.givenGift.deleteMany({ where: { id, ownerPhone } });

    return count > 0;
  }

  /**
   * The family's whole book, gone (decisions 957 and 801): every gift received at the functions,
   * struck ones too, and everything the number noted it gave. Takes the caller's transaction, so
   * the privacy module's erasure is one transaction with the rest of it. How many rows went.
   */
  async erase(
    transaction: Prisma.TransactionClient,
    bookingIds: readonly string[],
    ownerPhone: string | null,
  ): Promise<number> {
    const received =
      bookingIds.length === 0
        ? 0
        : (await transaction.gift.deleteMany({ where: { bookingId: { in: [...bookingIds] } } }))
            .count;
    const given =
      ownerPhone === null
        ? 0
        : (await transaction.givenGift.deleteMany({ where: { ownerPhone } })).count;

    return received + given;
  }

  /** Across functions, for the family's copy of its data (decision 957). */
  everyOfBookings(bookingIds: readonly string[]): Promise<GiftRow[]> {
    if (bookingIds.length === 0) {
      return Promise.resolve([]);
    }

    return this.root.gift.findMany({
      where: { bookingId: { in: [...bookingIds] } },
      select: ROW,
      orderBy: [{ writtenAt: 'asc' }, { id: 'asc' }],
    });
  }

  /** The root client's transaction, for erasing a family's whole book across functions. */
  transaction<Result>(work: (transaction: Prisma.TransactionClient) => Promise<Result>) {
    return this.root.$transaction(work);
  }
}
