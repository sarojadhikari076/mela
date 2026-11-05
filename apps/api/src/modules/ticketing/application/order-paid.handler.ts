import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { DomainEventRegistry } from '../../../core/outbox/domain-event-registry.js';
import {
  ATTENDEE_EMAIL_REQUESTED_TOPIC,
  ORDER_EMAIL_REQUESTED_TOPIC,
  ORDER_PAID_TOPIC,
  OrdersRepository,
} from '../../orders/index.js';
import { TicketsRepository } from '../infrastructure/tickets.repository.js';

import { OrderEmailService } from './order-email.service.js';

const payloadSchema = z.object({ orderId: z.uuid() });

@Injectable()
export class OrderPaidHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly orders: OrdersRepository,
    private readonly tickets: TicketsRepository,
    private readonly emails: OrderEmailService,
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

    await this.tickets.issue(order);

    // A guest added without an email has nothing sent until someone asks.
    if (!order.emailSentAt && order.sendEmail) {
      await this.emails.send(order);
    }

    await this.emails.sendToAttendees(order);
  }

  /** Each ticket is marked as it goes, so a retry only sends what didn't. */
  async sendAttendees(payload: unknown): Promise<void> {
    const order = await this.orders.find(payloadSchema.parse(payload).orderId);

    if (order) {
      await this.emails.sendToAttendees(order);
    }
  }

  /** Issues first, for an order whose first email never went. Asked for, so `emailSentAt` is no bar. */
  async resend(payload: unknown): Promise<void> {
    const order = await this.orders.find(payloadSchema.parse(payload).orderId);

    if (order) {
      await this.tickets.issue(order);
      await this.emails.send(order);
    }
  }
}
