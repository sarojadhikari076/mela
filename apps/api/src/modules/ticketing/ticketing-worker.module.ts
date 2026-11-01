import { Module } from '@nestjs/common';

import { EmailSender } from '../../core/email/email-sender.js';
import { OutboxWorkerModule } from '../../core/outbox/outbox-worker.module.js';
import { EventsWorkerModule } from '../events/index.js';
import { OrdersWorkerModule } from '../orders/index.js';
import { OrderPaidHandler } from './application/order-paid.handler.js';
import { TicketsRepository } from './infrastructure/tickets.repository.js';

/** The worker's side of ticketing. It has no controllers, so no HTTP code loads here. */
@Module({
  imports: [EventsWorkerModule, OrdersWorkerModule, OutboxWorkerModule],
  providers: [EmailSender, OrderPaidHandler, TicketsRepository],
})
export class TicketingWorkerModule {}
