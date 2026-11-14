import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import {
  ATTENDEE_EMAIL_REQUESTED_TOPIC,
  ORDER_EMAIL_REQUESTED_TOPIC,
  ORDER_PAID_TOPIC,
  OrdersRepository,
} from '../../orders/index.js';

import { OrderEmailService } from './order-email.service.js';
import { OrderTexts } from './order-text.service.js';
import { TicketIssuer } from './ticket-issuer.service.js';

const payloadSchema = z.object({ orderId: z.uuid() });

/** Runs every send, then throws what failed, so the job is retried for it alone. */
async function everyChannel(sends: readonly (() => Promise<void>)[]): Promise<void> {
  const failures: unknown[] = [];

  for (const send of sends) {
    try {
      await send();
    } catch (error) {
      failures.push(error);
    }
  }

  if (failures.length === 1) {
    throw failures[0];
  }

  if (failures.length > 1) {
    throw new AggregateError(failures, "More than one of an order's channels failed");
  }
}

@Injectable()
export class OrderPaidHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly orders: OrdersRepository,
    private readonly issuer: TicketIssuer,
    private readonly emails: OrderEmailService,
    private readonly texts: OrderTexts,
  ) {}

  onModuleInit(): void {
    this.registry.on(ORDER_PAID_TOPIC, (payload) => this.handle(payload));
    this.registry.on(ORDER_EMAIL_REQUESTED_TOPIC, (payload) => this.resend(payload));
    this.registry.on(ATTENDEE_EMAIL_REQUESTED_TOPIC, (payload) => this.sendAttendees(payload));
  }

  async handle(payload: unknown): Promise<void> {
    const { orderId } = payloadSchema.parse(payload);
    const order = await this.orders.find(orderId);

    if (!order) {
      return;
    }

    await this.issuer.issue(order);

    // Each channel is tried whatever happened to the one before, so an address Resend refuses
    // can't keep the SMS the buyer paid for from going. Each is sent at most once, so the retry
    // that follows a failure sends only what failed.
    await everyChannel([
      // A guest added without an email, or a buyer who chose their phone instead, gets no email.
      async () => {
        if (!order.emailSentAt && order.sendEmail) {
          await this.emails.send(order);
        }
      },
      () => this.emails.sendToAttendees(order),
      () => this.texts.send(order, 'TICKETS'),
    ]);
  }

  /** Each ticket is marked as it goes, so a retry only sends what didn't. */
  async sendAttendees(payload: unknown): Promise<void> {
    const order = await this.orders.find(payloadSchema.parse(payload).orderId);

    if (order) {
      await this.emails.sendToAttendees(order);
    }
  }

  /**
   * Issues first, for an order whose first email never went. Asked for, so `emailSentAt` is no
   * bar, and the tickets go again on every channel the order has.
   */
  async resend(payload: unknown): Promise<void> {
    const order = await this.orders.find(payloadSchema.parse(payload).orderId);

    if (order) {
      await this.issuer.issue(order);

      // A buyer who left the email out still has their number, and a resend is a paid SMS.
      if (order.email) {
        await this.emails.send(order);
      }

      await this.texts.send(order, 'RESEND');
    }
  }
}
