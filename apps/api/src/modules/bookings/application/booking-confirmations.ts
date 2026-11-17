import { Injectable } from '@nestjs/common';

import type { TenantTransaction } from '#core/tenancy/tenant-prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { mayTake } from '../domain/booking-status.js';
import { BookingsRepository } from '../infrastructure/bookings.repository.js';

import { BookingSteps } from './booking-steps.js';
import { PaidSoFar } from './paid-so-far.js';

/**
 * HELD → CONFIRMED (doc 22, P1e; decision 702): a booking is confirmed when the family has
 * accepted a quote and what they have paid covers its advance. P1f's payment recording calls this
 * inside the payment's own transaction, so a payment and the confirmation it earns succeed or fail
 * together; the booking's row lock serialises two payments arriving at once.
 */
@Injectable()
export class BookingConfirmations {
  constructor(
    private readonly bookings: BookingsRepository,
    private readonly steps: BookingSteps,
    private readonly paid: PaidSoFar,
    private readonly clock: Clock,
  ) {}

  /**
   * Confirms the booking if what is paid covers the accepted quote's advance. True when it is
   * confirmed now; false when it isn't held, has no accepted quote, or the advance isn't covered
   * yet. Repeating it changes nothing.
   *
   * `paidMinor` is what the caller counts, its own payment included. What is paid is read again
   * through `PaidSoFar` once the booking is locked, so two payments arriving together, each
   * counting without the other, still confirm the booking between them. Run it in the venue's
   * tenant context with an audit actor entered, as every step on a booking is recorded.
   */
  async confirmIfAdvanceCovered(
    transaction: TenantTransaction,
    bookingId: string,
    paidMinor: number,
  ): Promise<boolean> {
    const booking = await this.bookings.lock(transaction, bookingId);

    if (!booking || !mayTake('confirm', booking.status) || booking.advanceMinor === null) {
      return false;
    }

    const paid = Math.max(paidMinor, await this.paid.paidFor(transaction, bookingId));

    if (paid < booking.advanceMinor) {
      return false;
    }

    await this.bookings.update(transaction, bookingId, {
      status: 'CONFIRMED',
      heldUntil: null,
      confirmedAt: this.clock.now(),
    });
    await this.steps.record(transaction, booking, 'confirmed');

    return true;
  }
}
