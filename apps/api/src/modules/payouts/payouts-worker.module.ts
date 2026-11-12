import { Module } from '@nestjs/common';

import { LedgerService } from './application/ledger.service.js';
import { LedgerRepository } from './infrastructure/ledger.repository.js';

/**
 * The worker's side of payouts. It has no controllers, so no HTTP code loads here. Reconciliation
 * and refund runs complete and cancel orders in the worker, and post to the ledger as they do.
 */
@Module({
  providers: [LedgerRepository, LedgerService],
  exports: [LedgerService],
})
export class PayoutsWorkerModule {}
