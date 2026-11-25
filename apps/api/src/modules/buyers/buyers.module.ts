import { Module } from '@nestjs/common';

import { FamilyAccessModule } from '../hosts/index.js';
import { IssuesModule } from '../issues/index.js';
import { OccasionReachModule } from '../occasions/index.js';
import { OrdersModule } from '../orders/index.js';
import { PrivacyModule } from '../privacy/index.js';
import { TicketingModule } from '../ticketing/index.js';

import { AccountDataController } from './api/account-data.controller.js';
import { AccountIssuesController } from './api/account-issues.controller.js';
import { AccountController } from './api/account.controller.js';
import { AccountContacts } from './application/account-contacts.js';
import { AccountData } from './application/account-data.js';
import { AccountReach } from './application/account-reach.js';
import { AccountMobilesModule } from './infrastructure/account-mobiles.js';
import { BuyerContactsRepository } from './infrastructure/buyer-contacts.repository.js';

/** Buyer accounts (ADR 0012): what an account proved, and the orders and pages that reaches. */
@Module({
  imports: [
    AccountMobilesModule,
    FamilyAccessModule,
    OccasionReachModule,
    IssuesModule,
    OrdersModule,
    PrivacyModule,
    TicketingModule,
  ],
  controllers: [AccountController, AccountDataController, AccountIssuesController],
  providers: [AccountContacts, AccountData, AccountReach, BuyerContactsRepository],
})
export class BuyersModule {}
