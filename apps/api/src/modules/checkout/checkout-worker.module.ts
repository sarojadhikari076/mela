import { Module } from '@nestjs/common';

import { OutboxWorkerModule } from '../../core/outbox/outbox-worker.module.js';
import { ExpiredCheckoutsHandler } from './application/expired-checkouts.handler.js';
import { CheckoutsRepository } from './infrastructure/checkouts.repository.js';

/** The worker's side of checkout. It has no controllers, so no HTTP code loads here. */
@Module({
  imports: [OutboxWorkerModule],
  providers: [CheckoutsRepository, ExpiredCheckoutsHandler],
})
export class CheckoutWorkerModule {}
