import { Module } from '@nestjs/common';

import { SmsSender } from '#core/sms/sms-sender.js';

import { EventsModule } from '../events/index.js';
import { OrdersModule } from '../orders/index.js';

import {
  OrderTicketsController,
  OrganizationOrderTicketsController,
} from './api/order-tickets.controller.js';
import { TicketLookupsController } from './api/ticket-lookups.controller.js';
import { LookupCodeVerifier } from './application/lookup-code-verifier.service.js';
import { LookupContacts } from './application/lookup-contacts.js';
import { OrderTicketsService } from './application/order-tickets.service.js';
import { PassAdmits } from './application/pass-admits.js';
import { TicketIssuer } from './application/ticket-issuer.service.js';
import { TicketKeys } from './application/ticket-keys.js';
import { TicketLookupService } from './application/ticket-lookup.service.js';
import { TicketPdfService } from './application/ticket-pdf.service.js';
import { TicketQrs } from './application/ticket-qrs.service.js';
import { TicketLookupsRepository } from './infrastructure/ticket-lookups.repository.js';
import { TicketsRepository } from './infrastructure/tickets.repository.js';

@Module({
  imports: [EventsModule, OrdersModule],
  controllers: [
    OrderTicketsController,
    OrganizationOrderTicketsController,
    TicketLookupsController,
  ],
  providers: [
    PassAdmits,
    LookupCodeVerifier,
    LookupContacts,
    OrderTicketsService,
    SmsSender,
    TicketLookupService,
    TicketLookupsRepository,
    TicketIssuer,
    TicketKeys,
    TicketPdfService,
    TicketQrs,
    TicketsRepository,
  ],
  exports: [
    LookupCodeVerifier,
    LookupContacts,
    PassAdmits,
    TicketIssuer,
    TicketQrs,
    TicketsRepository,
  ],
})
export class TicketingModule {}
