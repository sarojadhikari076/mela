import {
  MAX_GIFTS_PER_FUNCTION,
  type GiftOp,
  type GiftOps,
  type GiftOpsResult,
  type GiftWrite,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import type { FamilyCredential } from '#core/family-proof/family-callers.js';
import {
  OccasionPrismaService,
  type OccasionTransaction,
} from '#core/occasion-scope/occasion-prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { FamilyPages } from '../../hosts/index.js';
import {
  GiftLimitError,
  GiftTableClosedError,
  GiftsNotAllowedError,
} from '../domain/gift-errors.js';
import { isWritable, mayStrike, mayWrite, writtenAtOf } from '../domain/ledger.js';
import { GiftsRepository } from '../infrastructure/gifts.repository.js';

import { GiftSeal } from './gift-seal.js';

/** How many more entries the function's ledger takes, counted down as a send writes. */
type Room = { left: number };

/** Who is writing, as the ops are applied. */
type Hand = {
  bookingId: string;
  currency: string;
  /** The delegate's id, or null for the host. */
  readerId: string | null;
  /** The delegate's name as the host gave it, or null for the host. */
  writer: string | null;
  mayStrike: (writtenBy: string | null) => boolean;
  now: Date;
};

/**
 * The gift table (P2d, decisions 951 and 953): what a phone at the table sends, written in the
 * order it was done. A write is kept once under the key the phone made, so a send retried after a
 * lost answer changes nothing; a mistake is struck, never rewritten or deleted, by whoever wrote it
 * or anyone with the ledger. None of it reaches the venue or its audit log (rule 4).
 */
@Injectable()
export class GiftTable {
  constructor(
    private readonly pages: FamilyPages,
    private readonly gifts: GiftsRepository,
    private readonly seal: GiftSeal,
    private readonly prisma: OccasionPrismaService,
    private readonly clock: Clock,
  ) {}

  async apply(
    credential: FamilyCredential,
    bookingId: string,
    { ops }: GiftOps,
  ): Promise<GiftOpsResult> {
    const caller = await this.pages.callerOf(credential);

    return this.pages.open(caller, bookingId, async ({ facts, access, delegates, phone }) => {
      if (!mayWrite(access)) {
        throw new GiftsNotAllowedError();
      }

      if (!isWritable(facts.status)) {
        throw new GiftTableClosedError();
      }

      const readerId = delegates.find((delegate) => delegate.phone === phone)?.id ?? null;
      const hand: Hand = {
        bookingId,
        currency: facts.currency,
        readerId: access.role === 'HOST' ? null : readerId,
        writer: access.role === 'HOST' ? null : access.name,
        mayStrike: (writtenBy) => mayStrike(access, readerId, writtenBy),
        now: this.clock.now(),
      };

      const results = await this.prisma.client.$transaction(async (transaction) => {
        await this.gifts.lock(transaction, bookingId);

        const room: Room = {
          left: MAX_GIFTS_PER_FUNCTION - (await this.gifts.count(transaction, bookingId)),
        };
        const done: GiftOpsResult['results'] = [];

        for (const op of ops) {
          done.push({ key: op.key, outcome: await this.applyOne(transaction, hand, op, room) });
        }

        return done;
      });

      return { results };
    });
  }

  private async applyOne(transaction: OccasionTransaction, hand: Hand, op: GiftOp, room: Room) {
    const existing = await this.gifts.byKey(transaction, hand.bookingId, op.key);

    if (op.op === 'WRITE') {
      if (!existing) {
        if (room.left <= 0) {
          throw new GiftLimitError();
        }

        await this.write(transaction, hand, op);
        room.left -= 1;
      }

      return 'WRITTEN' as const;
    }

    // Nothing by that key, or struck already: either way nothing live is left under it.
    if (!existing || existing.struckAt !== null) {
      return 'STRUCK' as const;
    }

    if (!hand.mayStrike(existing.writtenBy)) {
      return 'REFUSED' as const;
    }

    await this.gifts.strike(transaction, existing.id, hand.now);

    return 'STRUCK' as const;
  }

  private async write(transaction: OccasionTransaction, hand: Hand, op: GiftWrite): Promise<void> {
    const { key, giver, method, amountMinor, note, writtenAt } = op;

    await this.gifts.add(transaction, {
      bookingId: hand.bookingId,
      clientKey: key,
      writtenBy: hand.readerId,
      sealed: this.seal.sealGift(
        { giver, method, amountMinor, note, writer: hand.writer },
        hand.bookingId,
        key,
      ),
      currency: hand.currency,
      writtenAt: writtenAtOf(new Date(writtenAt), hand.now),
    });
  }
}
