import { Module } from '@nestjs/common';

import { MediaModule } from '../media/index.js';
import { PlatformLogModule } from '../platform-admin/index.js';

import { LedgerController } from './api/ledger.controller.js';
import { OrganizerCheckController } from './api/organizer-check.controller.js';
import { PlatformOrganizerChecksController } from './api/platform-organizer-checks.controller.js';
import { AccountSeal } from './application/account-seal.js';
import { LedgerService } from './application/ledger.service.js';
import { OrganizerCheckReview } from './application/organizer-check-review.service.js';
import { OrganizerChecksService } from './application/organizer-checks.service.js';
import { LedgerRepository } from './infrastructure/ledger.repository.js';
import { OrganizerChecksRepository } from './infrastructure/organizer-checks.repository.js';

/**
 * Paying organisers what Mela collected for them, and settling what they owe Mela (doc 12,
 * slice 10; decisions 463 and 464): the ledger, and the identity check before any payout. It
 * sits beside `orders` and below `checkout`, `box-office` and `refunds`, which post to the ledger
 * inside the transactions that move the money.
 */
@Module({
  imports: [MediaModule, PlatformLogModule],
  controllers: [LedgerController, OrganizerCheckController, PlatformOrganizerChecksController],
  providers: [
    AccountSeal,
    LedgerRepository,
    LedgerService,
    OrganizerCheckReview,
    OrganizerChecksRepository,
    OrganizerChecksService,
  ],
  exports: [LedgerService],
})
export class PayoutsModule {}
