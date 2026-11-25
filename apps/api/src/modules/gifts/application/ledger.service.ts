import {
  LEDGER_PROOF_HOURS,
  MAX_GIVEN_GIFTS,
  isUuid,
  type GiftEntry,
  type GiftLedger,
  type GivenGift,
  type NewGivenGift,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import type { FamilyCredential } from '#core/family-proof/family-callers.js';

import { FamilyPages } from '../../hosts/index.js';
import {
  GiftsNotAllowedError,
  GivenGiftLimitError,
  GivenGiftNotFoundError,
} from '../domain/gift-errors.js';
import {
  earlierByHousehold,
  householdKey,
  keepsTheBook,
  mayReadLedger,
  totalsOf,
  type EarlierFrom,
} from '../domain/ledger.js';
import {
  GiftsRepository,
  type GiftRow,
  type GivenRow,
} from '../infrastructure/gifts.repository.js';

import { GiftSeal } from './gift-seal.js';

/** A function of the family's, as its book dates what was received there. */
type FamilyFunction = {
  id: string;
  date: string | null;
  occasion: EarlierFrom['occasion'];
};

const dayOf = (date: Date) => date.toISOString().slice(0, 10);

/**
 * The sagun ledger (P2d, decisions 951 to 957): a function's gifts, their totals and, for the host,
 * what each household gave at the family's other functions and what the family gave them. Every
 * call asks for a proof made in the last day (955), and none reaches the venue (rule 4).
 */
@Injectable()
export class Ledger {
  constructor(
    private readonly pages: FamilyPages,
    private readonly gifts: GiftsRepository,
    private readonly seal: GiftSeal,
  ) {}

  async read(credential: FamilyCredential, bookingId: string): Promise<GiftLedger> {
    const caller = await this.pages.freshCallerOf(credential, LEDGER_PROOF_HOURS);
    const { currency, rows, isHost, phone } = await this.pages.open(
      caller,
      bookingId,
      async ({ facts, access, phone: memberPhone }) => {
        if (!mayReadLedger(access)) {
          throw new GiftsNotAllowedError();
        }

        return {
          currency: facts.currency,
          rows: await this.gifts.ofBooking(bookingId),
          isHost: keepsTheBook(access),
          // What the family gave is kept under the mobile its host is on the booking by.
          phone: memberPhone,
        };
      },
    );
    const gifts = rows.map((row) => this.opened(row));
    const given = isHost
      ? (await this.gifts.givenOf(phone)).map((row) => this.givenOf(row, phone))
      : null;
    const earlier =
      given === null ? null : earlierByHousehold(await this.earlier(credential, bookingId, given));

    return {
      currency,
      totals: totalsOf(gifts),
      entries: gifts.map((gift) => ({
        ...gift,
        earlier: earlier === null ? null : (earlier.get(householdKey(gift.giver)) ?? []),
      })),
      given,
    };
  }

  /** The host notes a gift the family gave at another household's function (decision 956). */
  async give(
    credential: FamilyCredential,
    bookingId: string,
    input: NewGivenGift,
  ): Promise<GivenGift> {
    const { phone, currency } = await this.asKeeper(credential, bookingId);

    if ((await this.gifts.countGiven(phone)) >= MAX_GIVEN_GIFTS) {
      throw new GivenGiftLimitError();
    }

    const { household, method, amountMinor, note, givenOn } = input;
    const row = await this.gifts.addGiven({
      ownerPhone: phone,
      sealed: this.seal.sealGiven({ household, method, amountMinor, note }, phone),
      currency,
      givenOn: new Date(`${givenOn}T00:00:00.000Z`),
    });

    return this.givenOf(row, phone);
  }

  /** The host takes a given gift out of the book, as their own note to change. */
  async ungive(credential: FamilyCredential, bookingId: string, givenId: string): Promise<void> {
    const { phone } = await this.asKeeper(credential, bookingId);

    if (!isUuid(givenId) || !(await this.gifts.removeGiven(phone, givenId))) {
      throw new GivenGiftNotFoundError();
    }
  }

  /**
   * The family's whole book, deleted (decision 957): every gift received at every function the
   * number hosts, at any venue, and everything it noted it gave. It can't be undone; the page asks
   * first and offers the download.
   */
  async erase(credential: FamilyCredential, bookingId: string): Promise<void> {
    const { phone } = await this.asKeeper(credential, bookingId);
    const hosted = await this.functionsOf(credential);

    await this.gifts.transaction((transaction) =>
      this.gifts.erase(
        transaction,
        hosted.map(({ id }) => id),
        phone,
      ),
    );
  }

  /** The host, by a fresh proof, on a booking that is theirs. */
  private async asKeeper(credential: FamilyCredential, bookingId: string) {
    const caller = await this.pages.freshCallerOf(credential, LEDGER_PROOF_HOURS);

    return this.pages.open(caller, bookingId, ({ facts, access, phone }) => {
      if (!keepsTheBook(access)) {
        throw new GiftsNotAllowedError();
      }

      return Promise.resolve({ phone, currency: facts.currency });
    });
  }

  /** Every function the number hosts, at any venue, as the family's page lists them. */
  private async functionsOf(credential: FamilyCredential): Promise<FamilyFunction[]> {
    const { bookings } = await this.pages.list(credential);

    return bookings
      .filter(({ access }) => access.role === 'HOST')
      .map(({ id, date, occasion }) => ({ id, date, occasion }));
  }

  /** What each household gave at the family's other functions, and what the family gave them. */
  private async earlier(
    credential: FamilyCredential,
    bookingId: string,
    given: readonly GivenGift[],
  ): Promise<EarlierFrom[]> {
    const others = (await this.functionsOf(credential)).filter(({ id }) => id !== bookingId);
    const byId = new Map(others.map((other) => [other.id, other]));
    const received = (await this.gifts.liveOfBookings([...byId.keys()])).map((row) => {
      const gift = this.opened(row);
      const at = byId.get(row.bookingId);

      return {
        household: gift.giver,
        kind: 'RECEIVED' as const,
        method: gift.method,
        amountMinor: gift.amountMinor,
        on: at?.date ?? null,
        occasion: at?.occasion ?? null,
        note: gift.note,
      };
    });

    return [
      ...received,
      ...given.map(({ household, method, amountMinor, note, givenOn }) => ({
        household,
        kind: 'GIVEN' as const,
        method,
        amountMinor,
        on: givenOn,
        occasion: null,
        note,
      })),
    ];
  }

  private opened(row: GiftRow): Omit<GiftEntry, 'earlier'> {
    const content = this.seal.openGift(row.sealed, row.bookingId, row.clientKey);

    return {
      id: row.id,
      key: row.clientKey,
      giver: content.giver,
      method: content.method,
      amountMinor: content.amountMinor,
      note: content.note,
      writtenAt: row.writtenAt.toISOString(),
      writer: content.writer,
      struck: row.struckAt !== null,
    };
  }

  private givenOf(row: GivenRow, phone: string): GivenGift {
    return { id: row.id, ...this.seal.openGiven(row.sealed, phone), givenOn: dayOf(row.givenOn) };
  }
}
