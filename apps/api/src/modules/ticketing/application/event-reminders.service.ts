import { Injectable, Logger } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { reportProblem } from '#core/errors/report-problem.js';
import { byPage, TimeBudget } from '#core/queue/batches.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../events/index.js';
import { OrdersRepository } from '../../orders/index.js';

import { OrderEmailService } from './order-email.service.js';

const HOUR_MS = 3_600_000;

/** Reminders go to events starting between these, so each run catches what the last left. */
const REMINDER_EARLIEST_HOURS = 2;
const REMINDER_LATEST_HOURS = 30;
/** Someone who just bought has the confirmation in front of them already. */
const REMINDER_SKIP_RECENT_HOURS = 12;

const EVENTS_PER_PAGE = 100;
const ORDERS_PER_PAGE = 200;
/** Inside the 15-minute interval, so one run is over before the next is due. */
const BUDGET_MS = 12 * 60_000;

/**
 * One reminder per order, the day before. A run walks every event in the window and every order
 * still owed, a page at a time, until it has sent them all or its time is up; the next run
 * carries on, and finds the orders already reminded gone from its query.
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
    const from = new Date(now + REMINDER_EARLIEST_HOURS * HOUR_MS);
    const to = new Date(now + REMINDER_LATEST_HOURS * HOUR_MS);
    const paidBefore = new Date(now - REMINDER_SKIP_RECENT_HOURS * HOUR_MS);
    const budget = new TimeBudget(BUDGET_MS);
    const events = byPage((page) => this.events.listStartingBetween(from, to, page), {
      batchSize: EVENTS_PER_PAGE,
      budget,
    });

    for await (const page of events) {
      for (const { id, organizationId } of page) {
        if (budget.isSpent) {
          return;
        }

        await this.cls.run(async () => {
          this.tenant.enter(organizationId);
          await this.remindEvent(id, paidBefore, budget);
        });
      }
    }
  }

  private async remindEvent(eventId: string, paidBefore: Date, budget: TimeBudget) {
    const due = byPage((page) => this.orders.listDueReminder(eventId, paidBefore, page), {
      batchSize: ORDERS_PER_PAGE,
      budget,
    });

    for await (const orders of due) {
      for (const order of orders) {
        try {
          await this.emails.sendReminder(order);
        } catch (error) {
          // One bad address mustn't hold up everyone else's reminder. It's tried again next run,
          // and this one walks past it, because each page starts after the last.
          reportProblem(this.logger, { err: error, orderId: order.id }, 'Event reminder failed');
        }
      }
    }
  }
}
