import { Module } from '@nestjs/common';

import { FamilyAccessModule } from '../hosts/index.js';
import { OrdersModule } from '../orders/index.js';
import { TicketingModule } from '../ticketing/index.js';

import { AccountController } from './api/account.controller.js';
import { AccountContacts } from './application/account-contacts.js';
import { AccountReach } from './application/account-reach.js';
import { BuyerContactsRepository } from './infrastructure/buyer-contacts.repository.js';

/** Buyer accounts (ADR 0012): what an account proved, and the orders and pages that reaches. */
@Module({
  imports: [FamilyAccessModule, OrdersModule, TicketingModule],
  controllers: [AccountController],
  providers: [AccountContacts, AccountReach, BuyerContactsRepository],
})
export class BuyersModule {}
