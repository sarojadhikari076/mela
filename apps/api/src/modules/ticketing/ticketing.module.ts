import { Module } from '@nestjs/common';

import { EventsModule } from '../events/index.js';
import { OrdersModule } from '../orders/index.js';

import {
  OrderTicketsController,
  OrganizationOrderTicketsController,
} from './api/order-tickets.controller.js';
import { TicketLookupsController } from './api/ticket-lookups.controller.js';
import { OrderTicketsService } from './application/order-tickets.service.js';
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
    OrderTicketsService,
    TicketLookupService,
    TicketLookupsRepository,
    TicketPdfService,
    TicketsRepository,
  ],
  exports: [TicketsRepository],
})
export class TicketingModule {}
