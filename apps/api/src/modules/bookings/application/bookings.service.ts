import type {
  AppointmentInput,
  BookingDetailsInput,
  BookingList,
  BookingListQuery,
  BookingView,
  EnquiryInput,
  Slot,
} from '@mela/contracts';
import { toCurrencyCode } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { toPage } from '#core/http/pagination.js';
import { toTextableNumber } from '#core/sms/phone-numbers.js';
import { PhoneNotTextableError } from '#core/sms/sms-errors.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { writeStaffPush } from '../../organizations/index.js';
import {
  AppointmentNotFoundError,
  BookingNotFoundError,
  SlotIsFreeError,
} from '../domain/booking-errors.js';
import { BookingListRepository } from '../infrastructure/booking-list.repository.js';
import { BookingNotesRepository } from '../infrastructure/booking-notes.repository.js';
import { BookingQuotesRepository } from '../infrastructure/booking-quotes.repository.js';
import { BookingsRepository, type LockedBooking } from '../infrastructure/bookings.repository.js';
import { ReceiptNamesRepository } from '../infrastructure/receipt-names.repository.js';

import { BookingHolds } from './booking-holds.service.js';
import { BookingSteps } from './booking-steps.js';

/** A number the family gave, as Mela stores it, or null for none. Refused unless Mela can text it. */
function phoneOf({ phone, country }: Pick<EnquiryInput, 'phone' | 'country'>): string | null {
  if (phone === '') {
    return null;
  }

  const textable = toTextableNumber(phone, country);

  if (textable === null) {
    throw new PhoneNotTextableError();
  }

  return textable;
}

/**
 * Enquiries and what a manager keeps on them (doc 22, P1d): logged in one step from a call or chat,
 * with the hall held or the family waitlisted in the same transaction when a slot is chosen, so a
 * refused hold leaves nothing half made. Then the family's details, the waitlist and visit and
 * tasting appointments.
 */
@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly bookings: BookingsRepository,
    private readonly notes: BookingNotesRepository,
    private readonly quotes: BookingQuotesRepository,
    private readonly holds: BookingHolds,
    private readonly steps: BookingSteps,
    private readonly listing: BookingListRepository,
    private readonly names: ReceiptNamesRepository,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  /**
   * The bookings list (decision 822). Held and confirmed bookings are worked through by the day
   * of their function, so that is their order unless another is asked for; the rest, newest first.
   */
  async list(query: BookingListQuery): Promise<BookingList> {
    const sort =
      query.sort ?? (query.status === 'HELD' || query.status === 'CONFIRMED' ? 'date' : 'newest');
    const [{ rows, total, counts }, venue] = await Promise.all([
      this.listing.list({ query, sort }),
      this.names.venue(this.tenant.organizationId),
    ]);

    return { ...toPage(rows, total, query), counts, currency: toCurrencyCode(venue.currency) };
  }

  get(id: string): Promise<BookingView> {
    return this.steps.get(id);
  }

  async logEnquiry(input: EnquiryInput): Promise<BookingView> {
    const familyPhone = phoneOf(input);
    const { currency } = await this.names.venue(this.tenant.organizationId);

    return this.prisma.client.$transaction(async (transaction) => {
      const id = await this.bookings.create(
        transaction,
        {
          source: input.source,
          occasion: input.occasion,
          familyName: input.familyName,
          familyPhone,
          guests: input.guests,
          notes: input.notes,
        },
        currency,
      );
      const booking: LockedBooking = {
        id,
        status: 'ENQUIRY',
        familyName: input.familyName,
        slot: null,
        heldUntil: null,
        advanceMinor: null,
        currency,
      };

      await this.steps.record(transaction, booking, 'logged');

      if (input.slot && input.then === 'HOLD') {
        await this.holds.holdIn(transaction, booking, input.slot);
        await this.steps.record(transaction, booking, 'held');
      }

      if (input.slot && input.then === 'WAITLIST') {
        await this.waitlistIn(transaction, booking, input.slot);
        await this.steps.record(transaction, booking, 'waitlisted');
      }

      // The rest of the team hears of it on their phones (decision 1001); whoever logged it doesn't.
      await writeStaffPush(transaction, {
        kind: 'NEW_ENQUIRY',
        organizationId: this.tenant.organizationId,
        bookingId: id,
        familyName: input.familyName,
        exceptUserId: this.tenant.memberOrNull?.userId ?? null,
      });

      return this.steps.viewIn(transaction, id);
    });
  }

  changeDetails(id: string, input: BookingDetailsInput): Promise<BookingView> {
    const familyPhone = phoneOf(input);

    return this.steps.step(id, 'edit', async (transaction) => {
      const before = await this.quotes.phoneFor(transaction, id);

      await this.bookings.update(transaction, id, {
        familyName: input.familyName,
        familyPhone,
        // A number nobody has proved isn't proved because the old one was.
        ...(before !== familyPhone && { phoneVerifiedAt: null }),
        occasion: input.occasion,
        guests: input.guests,
        notes: input.notes,
      });

      return 'changed';
    });
  }

  joinWaitlist(id: string, slot: Slot): Promise<BookingView> {
    return this.steps.step(id, 'waitlist', async (transaction, booking) => {
      await this.waitlistIn(transaction, booking, slot);

      return 'waitlisted';
    });
  }

  leaveWaitlist(id: string, entryId: string): Promise<BookingView> {
    return this.steps.step(id, 'edit', async (transaction) => {
      if ((await this.notes.removeFromWaitlist(transaction, id, entryId)) === 0) {
        throw new BookingNotFoundError();
      }

      return null;
    });
  }

  addAppointment(id: string, input: AppointmentInput): Promise<BookingView> {
    return this.steps.step(id, 'edit', async (transaction) => {
      await this.notes.addAppointment(transaction, id, input);

      return null;
    });
  }

  markAppointment(id: string, appointmentId: string, done: boolean): Promise<BookingView> {
    return this.steps.step(id, 'edit', async (transaction) => {
      const doneAt = done ? this.clock.now() : null;

      if ((await this.notes.markAppointment(transaction, id, appointmentId, doneAt)) === 0) {
        throw new AppointmentNotFoundError();
      }

      return null;
    });
  }

  removeAppointment(id: string, appointmentId: string): Promise<BookingView> {
    return this.steps.step(id, 'edit', async (transaction) => {
      if ((await this.notes.removeAppointment(transaction, id, appointmentId)) === 0) {
        throw new AppointmentNotFoundError();
      }

      return null;
    });
  }

  /** Only on a slot someone has: a free one is held, not waited for. */
  private async waitlistIn(
    transaction: TenantTransaction,
    booking: LockedBooking,
    slot: Slot,
  ): Promise<void> {
    if (!(await this.holds.isTaken(transaction, slot))) {
      throw new SlotIsFreeError();
    }

    await this.notes.addToWaitlist(transaction, booking.id, slot);
  }
}
