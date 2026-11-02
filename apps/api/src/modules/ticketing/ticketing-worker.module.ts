import { Module } from '@nestjs/common';

import { EmailSender } from '../../core/email/email-sender.js';
import { OutboxWorkerModule } from '../../core/outbox/outbox-worker.module.js';
import { EventsWorkerModule } from '../events/index.js';
import { OrdersWorkerModule } from '../orders/index.js';
import { OrderEmailService } from './application/order-email.service.js';
import { OrderPaidHandler } from './application/order-paid.handler.js';
import { TicketLookupEmailHandler } from './application/ticket-lookup-email.handler.js';
import { TicketPdfService } from './application/ticket-pdf.service.js';
import { TicketLookupsRepository } from './infrastructure/ticket-lookups.repository.js';
import { TicketsRepository } from './infrastructure/tickets.repository.js';

/** The worker's side of ticketing. It has no controllers, so no HTTP code loads here. */
@Module({
  imports: [EventsWorkerModule, OrdersWorkerModule, OutboxWorkerModule],
  providers: [
    EmailSender,
    OrderEmailService,
    OrderPaidHandler,
    TicketLookupEmailHandler,
    TicketLookupsRepository,
    TicketPdfService,
    TicketsRepository,
  ],
  exports: [TicketsRepository],
})
export class TicketingWorkerModule {}
