import { Module } from '@nestjs/common';

import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { TicketingWorkerModule } from '../ticketing/index.js';

import { BuyerDataCodeHandler } from './application/buyer-data-code.handler.js';
import { BuyerDataRepository } from './infrastructure/buyer-data.repository.js';

/** The worker's side of privacy: it sends the code that opens someone's own record. */
@Module({
  imports: [OutboxWorkerModule, TicketingWorkerModule],
  providers: [BuyerDataCodeHandler, BuyerDataRepository],
})
export class PrivacyWorkerModule {}
