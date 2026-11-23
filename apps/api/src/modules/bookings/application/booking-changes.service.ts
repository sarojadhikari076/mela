import type { BookingView, CancellationPreview, Slot } from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { Injectable } from '@nestjs/common';

import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { cancellationSettlement, daysLeft, mayChangeGuarantee } from '../domain/booking-changes.js';
import {
  GuaranteeDueError,
  HoldLapsedError,
  PaymentsWaitingError,
  QuoteNotAgreedError,
} from '../domain/booking-errors.js';
import { stillStands } from '../domain/slots.js';
import { BookingAgreementsRepository } from '../infrastructure/booking-agreements.repository.js';
import { BookingQuotesRepository } from '../infrastructure/booking-quotes.repository.js';
import { BookingsRepository, type LockedBooking } from '../infrastructure/bookings.repository.js';
import { PaymentsRepository } from '../infrastructure/payments.repository.js';

import { BookingHolds } from './booking-holds.service.js';
import { BookingQuotes } from './booking-quotes.service.js';
import { BookingSteps } from './booking-steps.js';
import { ScheduleFollowsAgreement } from './instalment-redraw.service.js';
import { PaidSoFar } from './paid-so-far.js';

/**
 * A booking's changes once the family has agreed a quote (doc 22, P1g; decisions 707 to 710):
 * moving the date, changing the plate count, and cancelling by the terms they agreed. Each is one
 * step under the booking's lock, taken before anything of the money's, as P1f's payments take it
 * (decision 722). A change that prices differently becomes a quote the family accepts by code;
 * the hall moves at once, under the exclusion constraint.
 */
@Injectable()
export class BookingChanges {
  constructor(
    private readonly steps: BookingSteps,
    private readonly holds: BookingHolds,
    private readonly quotes: BookingQuotes,
    private readonly quoteRows: BookingQuotesRepository,
    private readonly agreements: BookingAgreementsRepository,
    private readonly bookings: BookingsRepository,
    private readonly paid: PaidSoFar,
    private readonly payments: PaymentsRepository,
    private readonly schedule: ScheduleFollowsAgreement,
    private readonly prisma: TenantPrismaService,
    private readonly clock: Clock,
  ) {}

  /**
   * A new date, hall or shift. The blocks move in one transaction, refused with `SLOT_TAKEN` by
   * the database; the agreed choices are priced for the new slot, and a different price is a new
   * quote for the family (decision 709). A booking with no agreed quote just moves its hold.
   */
  async move(id: string, slot: Slot): Promise<BookingView> {
    // Read before the lock, as every quote's context is (see `QuoteContext`).
    const context = await this.quotes.contextFor(slot.date);

    return this.steps.step(id, 'change', async (transaction, booking) => {
      this.assertStands(booking);

      if (booking.advanceMinor === null) {
        await this.holds.holdIn(transaction, booking, slot);

        return 'moved';
      }

      await this.holds.moveIn(transaction, booking, slot);

      const requoted = await this.quotes.requoteIn(transaction, booking.id, slot, {}, context);

      // The balance falls the terms' days before the new day (decision 728).
      await this.schedule.redrawIn(transaction, booking.id);

      return requoted === null ? 'moved' : 'movedRequoted';
    });
  }

  /**
   * The plate count, until the agreed terms' final count is due (decision 706). The agreed choices
   * are priced with the new plates, and the family accepts the new total by code.
   */
  async changeGuarantee(id: string, plates: number): Promise<BookingView> {
    const { slot: before } = await this.steps.get(id);
    const context = before ? await this.quotes.contextFor(before.date) : null;

    return this.steps.step(id, 'change', async (transaction, booking) => {
      this.assertStands(booking);

      const agreement = await this.agreements.of(transaction, booking.id);
      const slot = booking.slot;

      if (!agreement || !slot) {
        throw new QuoteNotAgreedError();
      }

      const left = daysLeft(dateInNepal(this.clock.now()), slot.date);

      if (!mayChangeGuarantee({ daysLeft: left, guaranteeDays: agreement.terms.guaranteeDays })) {
        throw new GuaranteeDueError();
      }

      await this.quotes.requoteIn(transaction, booking.id, slot, { plates }, context);

      return 'guaranteeChanged';
    });
  }

  /**
   * Ends the booking. One the family agreed is settled by the terms they agreed on: of what was
   * seen paid, the share kept and the refund, and the share never paid, recorded on the booking
   * (decision 707). A record only: Mela moves no money (decision 663). The hall is freed.
   */
  cancel(id: string, reason: string): Promise<BookingView> {
    return this.steps.step(id, 'cancel', async (transaction, booking) => {
      const now = this.clock.now();

      // Money a cashier holds but hasn't seen would be missing from the refund: see it or void it
      // first (decision 707). Read once the booking is locked, which a new payment waits for.
      if ((await this.payments.waiting(booking.id, transaction)) > 0) {
        throw new PaymentsWaitingError();
      }

      const settlement = await this.settle(transaction, booking);

      await this.bookings.update(transaction, id, {
        status: 'CANCELLED',
        heldUntil: null,
        cancelledAt: now,
        cancelReason: reason || null,
      });

      if (settlement) {
        await this.agreements.recordCancellation(transaction, id, settlement);
      }

      await this.quoteRows.closeOpen(transaction, id, now);
      await this.holds.freeIn(transaction, booking);

      return settlement ? 'cancelledByTerms' : 'cancelled';
    });
  }

  /** A hold past its time is free for anyone, even before the sweep reaches it. */
  private assertStands(booking: LockedBooking): void {
    if (!stillStands(booking, this.clock.now())) {
      throw new HoldLapsedError();
    }
  }

  /**
   * What cancelling now would keep and refund (decision 1063), worked out as `cancel` records it,
   * so the dashboard can show the figures before staff agree to them. Reads only.
   */
  async cancellationPreview(id: string): Promise<CancellationPreview> {
    const { slot, status } = await this.steps.get(id);

    if (status === 'CANCELLED') {
      return { settlement: null };
    }

    return {
      settlement: await this.prisma.client.$transaction((transaction) =>
        this.settle(transaction, { id, slot }),
      ),
    };
  }

  private async settle(
    transaction: Parameters<PaidSoFar['paidFor']>[0],
    booking: Pick<LockedBooking, 'id' | 'slot'>,
  ) {
    const agreement = await this.agreements.of(transaction, booking.id);

    if (!agreement || !booking.slot) {
      return null;
    }

    const { keepBp, keptMinor, refundMinor, unpaidMinor } = cancellationSettlement({
      tiers: agreement.terms.cancellation,
      totalMinor: agreement.totalMinor,
      paidMinor: await this.paid.paidFor(transaction, booking.id),
      daysLeft: daysLeft(dateInNepal(this.clock.now()), booking.slot.date),
    });

    return { keepBp, keptMinor, refundMinor, unpaidMinor };
  }
}
