import { Module } from '@nestjs/common';

import { EmailSender } from '#core/email/email-sender.js';
import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { TicketLookupsRepository } from '../ticketing/index.js';

import { BuyerDataEmailHandler } from './application/buyer-data-email.handler.js';
import { BuyerDataRepository } from './infrastructure/buyer-data.repository.js';

/** The worker's side of privacy: it emails the code that opens someone's own record. */
@Module({
  imports: [OutboxWorkerModule],
  providers: [BuyerDataEmailHandler, BuyerDataRepository, EmailSender, TicketLookupsRepository],
})
export class PrivacyWorkerModule {}
