import { Injectable, Logger } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { Clock } from '../../../core/time/clock.js';
import { EventsService } from '../../events/index.js';
import { OrdersRepository } from '../../orders/index.js';

import { OrderEmailService } from './order-email.service.js';

const HOUR_MS = 3_600_000;

/** Reminders go to events starting between these, so each run catches what the last left. */
export const REMINDER_EARLIEST_HOURS = 2;
export const REMINDER_LATEST_HOURS = 30;
/** Someone who just bought has the confirmation in front of them already. */
export const REMINDER_SKIP_RECENT_HOURS = 12;

const EVENTS_PER_RUN = 100;
const ORDERS_PER_EVENT = 200;

/**
 * One reminder per order, the day before. A run sends at most a batch per event, and the next
 * run picks up the rest, because the window is far longer than the gap between runs.
 */
@Injectable()
export class EventReminders {
  private readonly logger = new Logger(EventReminders.name);

  constructor(
    private readonly events: EventsService,
    private readonly orders: OrdersRepository,
    private readonly emails: OrderEmailService,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly clock: Clock,
  ) {}

  async sendDue(): Promise<void> {
    const now = this.clock.now().getTime();
    const events = await this.events.listStartingBetween(
      new Date(now + REMINDER_EARLIEST_HOURS * HOUR_MS),
      new Date(now + REMINDER_LATEST_HOURS * HOUR_MS),
      EVENTS_PER_RUN,
    );
    const paidBefore = new Date(now - REMINDER_SKIP_RECENT_HOURS * HOUR_MS);

    for (const { id, organizationId } of events) {
      const due = await this.cls.run(() => {
        this.tenant.enter(organizationId);

        return this.orders.listDueReminder(id, paidBefore, ORDERS_PER_EVENT);
      });

      for (const order of due) {
        try {
          await this.emails.sendReminder(order);
        } catch (error) {
          // One bad address mustn't hold up everyone else's reminder. It's tried again next run.
          this.logger.error({ error, orderId: order.id }, 'Event reminder failed');
        }
      }
    }
  }
}
