import type { BookingView, Slot } from '@mela/contracts';
import { addDays, dateInNepal } from '@mela/i18n';
import { Injectable, Logger } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { AuditLog, SYSTEM_ACTOR } from '#core/audit/audit-log.js';
import { violatesConstraint } from '#core/database/prisma-errors.js';
import { reportProblem } from '#core/errors/report-problem.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { VenueReads } from '../../venues/index.js';
import {
  BookingTermsMissingError,
  QuoteAlreadyAcceptedError,
  SlotInPastError,
  SlotNotFoundError,
  SlotTakenError,
} from '../domain/booking-errors.js';
import { mayTake, STANDING } from '../domain/booking-status.js';
import { clashes, placementOf, startsAt, type SlotPlacement } from '../domain/slots.js';
import { BookingNotesRepository } from '../infrastructure/booking-notes.repository.js';
import { BookingQuotesRepository } from '../infrastructure/booking-quotes.repository.js';
import { BookingsRepository, type LockedBooking } from '../infrastructure/bookings.repository.js';
import {
  HallBlocksRepository,
  NO_OVERLAP_CONSTRAINT,
} from '../infrastructure/hall-blocks.repository.js';

import { BookingSteps } from './booking-steps.js';
import { WaitlistNotices } from './waitlist-notices.js';

const DAY_IN_MS = 86_400_000;
/** Whether a lapse tells the waitlist itself, or leaves it to a caller that is taking the slot. */
type LapseArgs = { tell: boolean };

/** Lapses handled in one run of the sweep, each in its own transaction. */
const SWEEP_BATCH = 100;

/**
 * A booking's hold on its hall (decisions 691 to 695): taking it, moving it, releasing it, the
 * lapse when `held_until` passes, and cancelling. Every step locks the booking row, writes its
 * blocks and its audit entry in one transaction, and leaves refusing a double booking to the
 * database. A step that frees a hall tells the waitlist in the same transaction.
 */
@Injectable()
export class BookingHolds {
  private readonly logger = new Logger(BookingHolds.name);

  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly steps: BookingSteps,
    private readonly bookings: BookingsRepository,
    private readonly notes: BookingNotesRepository,
    private readonly quotes: BookingQuotesRepository,
    private readonly blocks: HallBlocksRepository,
    private readonly venue: VenueReads,
    private readonly notices: WaitlistNotices,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly clock: Clock,
  ) {}

  hold(id: string, slot: Slot): Promise<BookingView> {
    return this.steps.step(id, 'hold', async (transaction, booking) => {
      await this.holdIn(transaction, booking, slot);

      return booking.slot && booking.status === 'HELD' ? 'moved' : 'held';
    });
  }

  /** Back to an enquiry, by hand: the family stays in the book and the hall is free. */
  release(id: string): Promise<BookingView> {
    return this.steps.step(id, 'release', async (transaction, booking) => {
      await this.bookings.update(transaction, id, { status: 'ENQUIRY', heldUntil: null });
      await this.freeIn(transaction, booking);

      return 'released';
    });
  }

  /**
   * Holds the hall for a booking already locked in `transaction`, for its venue's hold days. A
   * booking held elsewhere moves: its old blocks are released and the new ones written in the same
   * transaction, so it never holds both or neither. Refused with `SLOT_TAKEN` by the database.
   */
  async holdIn(transaction: TenantTransaction, booking: LockedBooking, slot: Slot): Promise<void> {
    const now = this.clock.now();
    const terms = await this.venue.terms(transaction);

    if (!terms) {
      throw new BookingTermsMissingError();
    }

    await this.keepQuoteToItsSlot(transaction, booking, slot, now);
    await this.standIn(transaction, booking, slot, async () => {
      await this.bookings.update(transaction, booking.id, {
        status: 'HELD',
        slot,
        heldUntil: new Date(now.getTime() + terms.holdDays * DAY_IN_MS),
      });
    });
  }

  /**
   * Moves a booking that stands in a hall to another slot, keeping its state: one transaction
   * releases its blocks and writes the new ones, so it never holds both or neither (P1g, decision
   * 709). The caller re-prices it.
   */
  async moveIn(transaction: TenantTransaction, booking: LockedBooking, slot: Slot): Promise<void> {
    await this.standIn(transaction, booking, slot, () =>
      this.bookings.update(transaction, booking.id, { slot }),
    );
  }

  /**
   * Writes the booking's blocks for `slot`, after `write` puts the booking there: the hall and
   * shift locked and read (decision 704), its old blocks released, any lapsed hold in the way let
   * go, and the waitlist told of what was freed only once the new blocks stand.
   */
  private async standIn(
    transaction: TenantTransaction,
    booking: LockedBooking,
    slot: Slot,
    write: () => Promise<void>,
  ): Promise<void> {
    const now = this.clock.now();

    // Locked before they are read, so the blocks are written from the times and parts that stand.
    await this.venue.lockForHold(transaction, slot.hallId, slot.shiftId);

    const placement = await this.placementOf(transaction, slot);

    if (startsAt(placement) <= now) {
      throw new SlotInPastError();
    }

    const stands = STANDING.includes(booking.status);
    // Slots this step frees, told only once the new block is written, so nobody waiting on the
    // slot being taken hears that it is free.
    const freed: Slot[] = stands && booking.slot ? [booking.slot] : [];

    if (stands) {
      await this.blocks.release(transaction, booking.id, now);
    }

    // A hold past its time that the sweep hasn't reached yet mustn't refuse a family a free hall.
    for (const lapsedId of await this.blocks.lapsedIn(transaction, placement, now)) {
      freed.push(...(await this.lapseIn(transaction, lapsedId, now, { tell: false })));
    }

    try {
      await this.blocks.block(transaction, booking.id, placement);
    } catch (error) {
      throw violatesConstraint(error, NO_OVERLAP_CONSTRAINT) ? new SlotTakenError() : error;
    }

    await write();
    // The family no longer waits on the slot it now holds.
    await this.notes.leaveSlot(transaction, booking.id, slot);

    for (const freedSlot of freed) {
      await this.tellWaitlist(transaction, freedSlot);
    }
  }

  /**
   * A quote is priced for its slot. One the family accepted holds the booking to it, so moving is
   * P1g's, with a new quote; an open one priced for another slot is replaced (decision 699).
   */
  private async keepQuoteToItsSlot(
    transaction: TenantTransaction,
    booking: LockedBooking,
    slot: Slot,
    now: Date,
  ): Promise<void> {
    if (booking.slot === null || sameSlot(booking.slot, slot)) {
      return;
    }

    if (booking.advanceMinor !== null) {
      throw new QuoteAlreadyAcceptedError();
    }

    await this.quotes.closeOpen(transaction, booking.id, now);
  }

  /** Whether a slot is taken right now, for joining its waitlist. */
  async isTaken(transaction: TenantTransaction, slot: Slot): Promise<boolean> {
    return !(await this.blocks.isFree(transaction, await this.placementOf(transaction, slot)));
  }

  /**
   * Every hold past its time, across every venue, each in that venue's own context and its own
   * transaction, so one venue's problem never holds up another's. Safe to run twice at once: a
   * lapse re-reads the locked row and does nothing to a booking that has moved on.
   */
  async lapseDue(): Promise<void> {
    const now = this.clock.now();

    for (const { id, organizationId } of await this.bookings.dueLapses(now, SWEEP_BATCH)) {
      await this.asVenue(organizationId, id, 'Lapsing a hold failed', () =>
        this.prisma.client.$transaction((transaction) =>
          this.lapseIn(transaction, id, now, { tell: true }),
        ),
      );
    }
  }

  /** Confirmed bookings whose day has passed in Nepal, from the next midnight. */
  async completeDue(): Promise<void> {
    const before = dateInNepal(this.clock.now());

    for (const { id, organizationId } of await this.bookings.dueCompletions(before, SWEEP_BATCH)) {
      await this.asVenue(organizationId, id, 'Completing a booking failed', () =>
        this.prisma.client.$transaction(async (transaction) => {
          const booking = await this.bookings.lock(transaction, id);

          if (booking && mayTake('complete', booking.status)) {
            await this.bookings.update(transaction, id, {
              status: 'COMPLETED',
              completedAt: this.clock.now(),
            });
            await this.steps.record(transaction, booking, 'completed');
          }
        }),
      );
    }
  }

  private async asVenue(
    organizationId: string,
    bookingId: string,
    problem: string,
    work: () => Promise<unknown>,
  ): Promise<void> {
    try {
      await this.cls.run(async () => {
        this.tenant.enter(organizationId);
        this.audit.enter(SYSTEM_ACTOR);
        await work();
      });
    } catch (error) {
      reportProblem(this.logger, { err: error, bookingId }, problem);
    }
  }

  /**
   * Lapses one hold if it is still a hold past its time: back to an enquiry, the hall freed. The
   * slot it freed, if any, for a caller that tells the waitlist itself. A hold another transaction
   * has locked is skipped, so two steps lapsing each other's holds never deadlock (decision 694).
   */
  private async lapseIn(
    transaction: TenantTransaction,
    id: string,
    now: Date,
    { tell }: LapseArgs,
  ): Promise<Slot[]> {
    const booking = await this.bookings.lock(transaction, id, { skipLocked: true });

    if (!booking?.heldUntil || !mayTake('lapse', booking.status) || booking.heldUntil > now) {
      return [];
    }

    await this.bookings.update(transaction, id, {
      status: 'ENQUIRY',
      heldUntil: null,
      lapsedAt: now,
    });
    await this.steps.record(transaction, booking, 'lapsed');

    if (tell) {
      await this.freeIn(transaction, booking);

      return [];
    }

    await this.blocks.release(transaction, booking.id, now);

    return booking.slot ? [booking.slot] : [];
  }

  /** Releases the booking's blocks, then tells anyone waiting on a slot that is now free. */
  async freeIn(transaction: TenantTransaction, booking: LockedBooking): Promise<void> {
    const released = await this.blocks.release(transaction, booking.id, this.clock.now());

    if (released > 0 && booking.slot) {
      await this.tellWaitlist(transaction, booking.slot);
    }
  }

  /**
   * The waitlist entries a freed slot might concern: the same physical halls on that day or the
   * days beside it, since a shift can run past midnight. Each is told only if its own slot is now
   * wholly free, as a combined hall is only when every part it stands on is.
   */
  private async tellWaitlist(transaction: TenantTransaction, freedSlot: Slot): Promise<void> {
    const [halls, shifts] = await Promise.all([
      this.venue.hallsInUse(transaction),
      this.venue.shiftsInUse(transaction),
    ]);
    const freed = placementOf(freedSlot, halls, shifts);

    if (!freed) {
      return;
    }

    const waiting = await this.bookings.waiting(
      addDays(freedSlot.date, -1),
      addDays(freedSlot.date, 1),
      transaction,
    );
    const toTell = [];

    for (const entry of waiting) {
      const placement = placementOf(entry.slot, halls, shifts);

      if (
        placement &&
        clashes(placement, freed) &&
        (await this.blocks.isFree(transaction, placement))
      ) {
        toTell.push({ ...entry, entryId: entry.id });
      }
    }

    if (toTell.length > 0) {
      await this.notes.markFreed(
        transaction,
        toTell.map(({ entryId }) => entryId),
        this.clock.now(),
      );
      await this.notices.slotFreed(transaction, toTell);
    }
  }

  private async placementOf(transaction: TenantTransaction, slot: Slot): Promise<SlotPlacement> {
    const [halls, shifts] = await Promise.all([
      this.venue.hallsInUse(transaction),
      this.venue.shiftsInUse(transaction),
    ]);
    const placement = placementOf(slot, halls, shifts);

    if (!placement) {
      throw new SlotNotFoundError();
    }

    return placement;
  }
}

const sameSlot = (first: Slot, second: Slot) =>
  first.hallId === second.hallId && first.shiftId === second.shiftId && first.date === second.date;
