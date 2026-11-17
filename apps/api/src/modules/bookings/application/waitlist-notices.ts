import type { Slot } from '@mela/contracts';
import { bikramSambatFor, NEPAL_TIME_ZONE } from '@mela/i18n';
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { z } from 'zod';

import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { writeOutboxEventIn } from '#core/outbox/outbox.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import type { TenantTransaction } from '#core/tenancy/tenant-prisma.service.js';

import { BookingMessages } from '../../messaging/index.js';
import { LimitReachedError } from '../../platform-settings/index.js';
import { VenueReads } from '../../venues/index.js';
import { BookingsRepository } from '../infrastructure/bookings.repository.js';
import { ReceiptNamesRepository } from '../infrastructure/receipt-names.repository.js';

/** A family whose slot came free, to be told. */
export type FreedSlot = { entryId: string; bookingId: string; familyName: string; slot: Slot };

/** Written in the transaction that frees the slot, and sent once it commits (decision 727). */
export const WAITLIST_FREED_TOPIC = 'booking.waitlist.freed';

const freedSchema = z.object({
  organizationId: z.uuid(),
  entryId: z.uuid(),
  bookingId: z.uuid(),
  hallId: z.uuid(),
  shiftId: z.uuid(),
  date: z.iso.date(),
});

/**
 * How a family on the waitlist hears that its slot is free (decision 665). The entry's `freed_at`
 * is written either way, in the transaction that freed the slot, so the calendar and the booking
 * say "free now, call them".
 */
export abstract class WaitlistNotices {
  abstract slotFreed(transaction: TenantTransaction, freed: readonly FreedSlot[]): Promise<void>;
}

/**
 * Texts each waiting family (decision 727), after the slot's transaction commits: an outbox event
 * per entry in that transaction, which the worker turns into an SMS. A step that rolls back tells
 * nobody, and a slot freed twice texts its family once, by its key.
 */
@Injectable()
export class TextedWaitlistNotices extends WaitlistNotices {
  constructor(private readonly tenant: TenantContext) {
    super();
  }

  async slotFreed(transaction: TenantTransaction, freed: readonly FreedSlot[]): Promise<void> {
    for (const { entryId, bookingId, slot } of freed) {
      await writeOutboxEventIn(transaction, WAITLIST_FREED_TOPIC, {
        organizationId: this.tenant.organizationId,
        entryId,
        bookingId,
        ...slot,
      });
    }
  }
}

/** The text itself, in the venue's context; the worker's handler calls it for each event. */
@Injectable()
export class WaitlistTexts {
  private readonly logger = new Logger(WaitlistTexts.name);

  constructor(
    private readonly bookings: BookingsRepository,
    private readonly venue: VenueReads,
    private readonly names: ReceiptNamesRepository,
    private readonly messages: BookingMessages,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
  ) {}

  async send(payload: unknown): Promise<void> {
    const { organizationId, entryId, bookingId, hallId, shiftId, date } =
      freedSchema.parse(payload);

    await this.cls.run(async () => {
      this.tenant.enter(organizationId);

      const [booking, halls, shifts, venue] = await Promise.all([
        this.bookings.view(bookingId),
        this.venue.hallsInUse(),
        this.venue.shiftsInUse(),
        this.names.venue(organizationId),
      ]);

      if (!booking?.phone || booking.status !== 'ENQUIRY') {
        return;
      }

      const hall = halls.find(({ id }) => id === hallId)?.name ?? '';
      const shift = shifts.find(({ id }) => id === shiftId)?.name ?? '';
      const day =
        bikramSambatFor(`${date}T00:00:00+05:45`, { timeZone: NEPAL_TIME_ZONE, language: 'ne' }) ??
        date;

      try {
        await this.messages.send({
          organizationId,
          bookingId,
          purpose: 'WAITLIST',
          key: `waitlist:${entryId}:${date}`,
          to: booking.phone,
          text: `${venue.name}: ${booking.familyName}, ${day} को ${hall} (${shift}) अब खाली छ। बुक गर्न हामीलाई फोन गर्नुहोस्।`,
          tag: 'waitlist',
        });
      } catch (error) {
        if (!(error instanceof LimitReachedError)) {
          throw error;
        }

        this.logger.warn({ bookingId }, 'No texts left today for a waitlist notice');
      }
    });
  }
}

/** Hands each freed slot's event to `WaitlistTexts`, in the worker. */
@Injectable()
export class WaitlistTextsHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly texts: WaitlistTexts,
  ) {}

  onModuleInit(): void {
    this.registry.on(WAITLIST_FREED_TOPIC, (payload) => this.texts.send(payload));
  }
}
