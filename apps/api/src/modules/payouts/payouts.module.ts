import { Module } from '@nestjs/common';

import { LedgerController } from './api/ledger.controller.js';
import { LedgerService } from './application/ledger.service.js';
import { LedgerRepository } from './infrastructure/ledger.repository.js';

/**
 * Paying organisers what Mela collected for them, and settling what they owe Mela (doc 12,
 * slice 10; decision 463). It sits beside `orders` and below `checkout`, `box-office` and
 * `refunds`, which post to the ledger inside the transactions that move the money.
 */
@Module({
  controllers: [LedgerController],
  providers: [LedgerRepository, LedgerService],
  exports: [LedgerService],
})
export class PayoutsModule {}
