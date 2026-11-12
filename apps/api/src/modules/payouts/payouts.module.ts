import { Module } from '@nestjs/common';

import { MediaModule } from '../media/index.js';
import { OrdersModule } from '../orders/index.js';
import { PlatformLogModule } from '../platform-admin/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';

import { LedgerController } from './api/ledger.controller.js';
import { OrganizerCheckController } from './api/organizer-check.controller.js';
import { PayoutsController } from './api/payouts.controller.js';
import { PlatformDoorFeesController } from './api/platform-door-fees.controller.js';
import { PlatformOrganizerChecksController } from './api/platform-organizer-checks.controller.js';
import { PlatformPayoutsController } from './api/platform-payouts.controller.js';
import { AccountSeal } from './application/account-seal.js';
import { DoorFeesService } from './application/door-fees.service.js';
import { LedgerService } from './application/ledger.service.js';
import { OrganizerCheckReview } from './application/organizer-check-review.service.js';
import { OrganizerChecksService } from './application/organizer-checks.service.js';
import { OrganisationPayoutPolicy, PayoutPolicySource } from './application/payout-policy.js';
import { PayoutsReview } from './application/payouts-review.service.js';
import { PayoutsService } from './application/payouts.service.js';
import { LedgerRepository } from './infrastructure/ledger.repository.js';
import { OrganizerChecksRepository } from './infrastructure/organizer-checks.repository.js';
import { PayoutsRepository } from './infrastructure/payouts.repository.js';

/**
 * Paying organisers what Mela collected for them, and settling what they owe Mela (doc 12,
 * slice 10; decisions 463 and 464): the ledger, and the identity check before any payout. It
 * sits beside `orders` and below `checkout`, `box-office` and `refunds`, which post to the ledger
 * inside the transactions that move the money.
 */
@Module({
  imports: [MediaModule, OrdersModule, PlatformLogModule, PlatformSettingsModule],
  controllers: [
    LedgerController,
    OrganizerCheckController,
    PayoutsController,
    PlatformDoorFeesController,
    PlatformOrganizerChecksController,
    PlatformPayoutsController,
  ],
  providers: [
    DoorFeesService,
    AccountSeal,
    LedgerRepository,
    LedgerService,
    OrganizerCheckReview,
    OrganizerChecksRepository,
    OrganizerChecksService,
    PayoutsRepository,
    PayoutsReview,
    PayoutsService,
    // Every organiser is new until stream B's policy is bound here (decision 466).
    { provide: PayoutPolicySource, useClass: OrganisationPayoutPolicy },
  ],
  exports: [LedgerService],
})
export class PayoutsModule {}
