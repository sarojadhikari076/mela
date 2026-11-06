import { Module } from '@nestjs/common';

import { EventsModule } from '../events/index.js';
import { OrdersModule } from '../orders/index.js';

import {
  OrderTicketsController,
  OrganizationOrderTicketsController,
} from './api/order-tickets.controller.js';
import { TicketLookupsController } from './api/ticket-lookups.controller.js';
import { LookupCodeVerifier } from './application/lookup-code-verifier.service.js';
import { OrderTicketsService } from './application/order-tickets.service.js';
import { TicketIssuer } from './application/ticket-issuer.service.js';
import { TicketLookupService } from './application/ticket-lookup.service.js';
import { TicketPdfService } from './application/ticket-pdf.service.js';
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
    LookupCodeVerifier,
    OrderTicketsService,
    TicketLookupService,
    TicketLookupsRepository,
    TicketIssuer,
    TicketPdfService,
    TicketsRepository,
  ],
  exports: [LookupCodeVerifier, TicketIssuer, TicketsRepository],
})
export class TicketingModule {}
