import type { Slot } from '@mela/contracts';
import { Injectable, Logger } from '@nestjs/common';

import type { TenantTransaction } from '#core/tenancy/tenant-prisma.service.js';

/** A family whose slot came free, to be told. */
export type FreedSlot = { entryId: string; bookingId: string; familyName: string; slot: Slot };

/**
 * How a family on the waitlist hears that its slot is free (decision 665). The entry's `freed_at`
 * is written either way, in the transaction that freed the slot, so the calendar and the booking
 * say "free now, call them". The message itself waits for the seam that lets a message belong to a
 * booking (P1f, palace-money); until then this records that one was due (decision 695).
 */
export abstract class WaitlistNotices {
  abstract slotFreed(transaction: TenantTransaction, freed: readonly FreedSlot[]): Promise<void>;
}

@Injectable()
export class LoggedWaitlistNotices extends WaitlistNotices {
  private readonly logger = new Logger(LoggedWaitlistNotices.name);

  slotFreed(_transaction: TenantTransaction, freed: readonly FreedSlot[]): Promise<void> {
    for (const { bookingId, slot } of freed) {
      this.logger.log({ bookingId, date: slot.date }, 'A waitlisted slot came free');
    }

    return Promise.resolve();
  }
}
