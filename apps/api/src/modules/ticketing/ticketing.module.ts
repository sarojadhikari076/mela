import { Module } from '@nestjs/common';

import { EventsModule } from '../events/index.js';
import { OrdersModule } from '../orders/index.js';
import { OrderTicketsController } from './api/order-tickets.controller.js';
import { OrderTicketsService } from './application/order-tickets.service.js';
import { TicketsRepository } from './infrastructure/tickets.repository.js';

@Module({
  imports: [EventsModule, OrdersModule],
  controllers: [OrderTicketsController],
  providers: [OrderTicketsService, TicketsRepository],
  exports: [TicketsRepository],
})
export class TicketingModule {}
