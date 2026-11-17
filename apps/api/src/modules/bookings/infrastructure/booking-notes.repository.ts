import { isUuid, type AppointmentInput, type Slot } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';
import type { TenantTransaction } from '#core/tenancy/tenant-prisma.service.js';

import { toDay } from './bookings.repository.js';

/**
 * What a manager keeps beside a booking: the slots its family waits on and its visit and tasting
 * appointments. Each write names the booking as well as the row, so an id from another booking,
 * or another venue, changes nothing.
 */
@Injectable()
export class BookingNotesRepository {
  constructor(private readonly tenant: TenantContext) {}

  /** On the waitlist again: an entry whose slot freed once waits afresh. */
  async addToWaitlist(transaction: TenantTransaction, bookingId: string, slot: Slot) {
    const where = { bookingId, hallId: slot.hallId, shiftId: slot.shiftId, date: toDay(slot.date) };
    const { count } = await transaction.waitlistEntry.updateMany({
      where,
      data: { freedAt: null },
    });

    if (count === 0) {
      await transaction.waitlistEntry.create({
        data: { ...where, organizationId: this.tenant.organizationId },
      });
    }
  }

  /** A family stops waiting on a slot it now holds. */
  async leaveSlot(transaction: TenantTransaction, bookingId: string, slot: Slot) {
    await transaction.waitlistEntry.deleteMany({
      where: { bookingId, hallId: slot.hallId, shiftId: slot.shiftId, date: toDay(slot.date) },
    });
  }

  /** How many there were: 0 when no such entry is on this booking. */
  async removeFromWaitlist(transaction: TenantTransaction, bookingId: string, entryId: string) {
    if (!isUuid(entryId)) {
      return 0;
    }

    const { count } = await transaction.waitlistEntry.deleteMany({
      where: { id: entryId, bookingId },
    });

    return count;
  }

  async markFreed(transaction: TenantTransaction, entryIds: readonly string[], at: Date) {
    if (entryIds.length > 0) {
      await transaction.waitlistEntry.updateMany({
        where: { id: { in: [...entryIds] }, freedAt: null },
        data: { freedAt: at },
      });
    }
  }

  async addAppointment(transaction: TenantTransaction, bookingId: string, input: AppointmentInput) {
    await transaction.bookingAppointment.create({
      data: {
        organizationId: this.tenant.organizationId,
        bookingId,
        kind: input.kind,
        at: new Date(input.at),
        note: input.note,
      },
    });
  }

  /** How many there were: 0 when no such appointment is on this booking. */
  async markAppointment(
    transaction: TenantTransaction,
    bookingId: string,
    appointmentId: string,
    doneAt: Date | null,
  ): Promise<number> {
    if (!isUuid(appointmentId)) {
      return 0;
    }

    const { count } = await transaction.bookingAppointment.updateMany({
      where: { id: appointmentId, bookingId },
      data: { doneAt },
    });

    return count;
  }

  async removeAppointment(
    transaction: TenantTransaction,
    bookingId: string,
    appointmentId: string,
  ): Promise<number> {
    if (!isUuid(appointmentId)) {
      return 0;
    }

    const { count } = await transaction.bookingAppointment.deleteMany({
      where: { id: appointmentId, bookingId },
    });

    return count;
  }
}
