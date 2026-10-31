import { Module } from '@nestjs/common';

import { EventsModule } from '../events/index.js';
import { InventoryModule } from '../inventory/index.js';
import { TicketTypesController } from './api/ticket-types.controller.js';
import { TicketTypesService } from './application/ticket-types.service.js';
import { TicketTypesRepository } from './infrastructure/ticket-types.repository.js';

@Module({
  imports: [EventsModule, InventoryModule],
  controllers: [TicketTypesController],
  providers: [TicketTypesRepository, TicketTypesService],
})
export class CatalogModule {}
