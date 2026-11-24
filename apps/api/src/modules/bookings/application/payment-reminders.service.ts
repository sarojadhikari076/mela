import {
  NEPAL_TIME_ZONE,
  addDays,
  bikramSambatFor,
  dateInNepal,
  formatMoney,
  hourInNepal,
  LANGUAGE_LOCALES,
} from '@mela/i18n';
import { Injectable, Logger } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { reportProblem } from '#core/errors/report-problem.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { BookingMessages } from '../../messaging/index.js';
import { LimitReachedError } from '../../platform-settings/index.js';
import { instalmentDues } from '../domain/instalment-dues.js';
import { BookingsRepository } from '../infrastructure/bookings.repository.js';
import { InstalmentsRepository } from '../infrastructure/instalments.repository.js';
import { PaymentsRepository } from '../infrastructure/payments.repository.js';
import { ReceiptNamesRepository } from '../infrastructure/receipt-names.repository.js';

/** Days ahead of an instalment's day that the family is reminded of it. */
const DAYS_BEFORE = 3;
/** How long after its day an unpaid instalment is still worth one text. */
const OVERDUE_FOR = 30;
/** Families hear about money between 09:00 and 20:00 in Nepal, never at night (decision 738). */
const WAKING_HOURS = { from: 9, until: 20 } as const;

type Kind = 'soon' | 'overdue';

/**
 * Texts a family what is due on their booking (decision 726): once when an instalment is due in
 * the next three days, and once when its day has passed with something still owed. Each text is
 * named by its booking's day and kind, so a sweep run every hour sends each once (decision 721),
 * and one a sweep missed, with the day's texts used up or the worker down, goes on the next. Only
 * confirmed money counts as paid. A sweep at night sends nothing, so the first one after 09:00 sends
 * what the night held back.
 */
@Injectable()
export class PaymentReminders {
  private readonly logger = new Logger(PaymentReminders.name);

  constructor(
    private readonly instalments: InstalmentsRepository,
    private readonly payments: PaymentsRepository,
    private readonly bookings: BookingsRepository,
    private readonly names: ReceiptNamesRepository,
    private readonly messages: BookingMessages,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly clock: Clock,
  ) {}

  async sendDue(): Promise<void> {
    const now = this.clock.now();
    const hour = hourInNepal(now);

    if (hour < WAKING_HOURS.from || hour >= WAKING_HOURS.until) {
      return;
    }

    const today = dateInNepal(now);
    const due = await this.instalments.bookingsDueBetween(
      addDays(today, -OVERDUE_FOR),
      addDays(today, DAYS_BEFORE),
    );

    for (const { organizationId, bookingId } of due) {
      try {
        await this.cls.run(async () => {
          this.tenant.enter(organizationId);
          await this.remind(bookingId, today);
        });
      } catch (error) {
        if (!(error instanceof LimitReachedError)) {
          reportProblem(this.logger, { err: error, bookingId }, 'A payment reminder failed');
        }
      }
    }
  }

  private async remind(bookingId: string, today: string): Promise<void> {
    const [booking, schedule, paid, venue] = await Promise.all([
      this.bookings.view(bookingId),
      this.instalments.ofBooking(bookingId),
      this.payments.confirmed(null, bookingId),
      this.names.venue(this.tenant.organizationId),
    ]);

    if (!booking?.phone) {
      return;
    }

    const owed = new Map<string, number>();

    for (const { dueOn, dueMinor } of instalmentDues(schedule, paid, today).instalments) {
      // Not on the day itself: a family is usually at the venue when an advance falls due.
      if (dueMinor > 0 && dueOn !== today && dueOn <= addDays(today, DAYS_BEFORE)) {
        owed.set(dueOn, (owed.get(dueOn) ?? 0) + dueMinor);
      }
    }

    for (const [dueOn, dueMinor] of owed) {
      const kind: Kind = dueOn > today ? 'soon' : 'overdue';
      const amount = formatMoney(
        { amountMinor: dueMinor, currency: booking.currency },
        LANGUAGE_LOCALES.ne,
      );
      const day =
        bikramSambatFor(`${dueOn}T00:00:00+05:45`, { timeZone: NEPAL_TIME_ZONE, language: 'ne' }) ??
        dueOn;

      await this.messages.send({
        organizationId: this.tenant.organizationId,
        bookingId,
        purpose: 'REMINDER',
        key: `reminder:${dueOn}:${kind}`,
        to: booking.phone,
        text:
          kind === 'soon'
            ? `${venue.name}: ${booking.familyName}, ${day} मा ${amount} तिर्नुपर्ने छ। धन्यवाद।`
            : `${venue.name}: ${booking.familyName}, ${day} मा तिर्नुपर्ने ${amount} अझै बाँकी छ।`,
        tag: 'reminder',
      });
    }
  }
}
