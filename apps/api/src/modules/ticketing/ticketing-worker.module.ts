import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { EmailSender } from '#core/email/email-sender.js';
import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { EventsWorkerModule } from '../events/index.js';
import { MessagingModule } from '../messaging/index.js';
import { OrdersWorkerModule } from '../orders/index.js';

import {
  EVENT_REMINDERS_QUEUE,
  EventRemindersProcessor,
} from './application/event-reminders.processor.js';
import { EventReminders } from './application/event-reminders.service.js';
import { LookupCodeIssuer } from './application/lookup-code-issuer.service.js';
import { OrderEmailService } from './application/order-email.service.js';
import { OrderPaidHandler } from './application/order-paid.handler.js';
import { OrderTexts } from './application/order-text.service.js';
import { TicketIssuer } from './application/ticket-issuer.service.js';
import { TicketLookupCodeHandler } from './application/ticket-lookup-code.handler.js';
import { TicketPdfService } from './application/ticket-pdf.service.js';
import { TicketLookupsRepository } from './infrastructure/ticket-lookups.repository.js';
import { TicketsRepository } from './infrastructure/tickets.repository.js';

/** The worker's side of ticketing. It has no controllers, so no HTTP code loads here. */
@Module({
  imports: [
    BullModule.registerQueue({ name: EVENT_REMINDERS_QUEUE }),
    EventsWorkerModule,
    MessagingModule,
    OrdersWorkerModule,
    OutboxWorkerModule,
  ],
  providers: [
    EmailSender,
    EventReminders,
    EventRemindersProcessor,
    LookupCodeIssuer,
    OrderEmailService,
    OrderPaidHandler,
    OrderTexts,
    TicketIssuer,
    TicketLookupCodeHandler,
    TicketLookupsRepository,
    TicketPdfService,
    TicketsRepository,
  ],
  exports: [LookupCodeIssuer, TicketIssuer, TicketsRepository],
})
export class TicketingWorkerModule {}
