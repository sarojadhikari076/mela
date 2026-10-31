import { Module } from '@nestjs/common';

import { EventsModule } from '../events/index.js';
import { InventoryModule } from '../inventory/index.js';
import { TicketCategoriesController } from './api/ticket-categories.controller.js';
import { TicketTypesController } from './api/ticket-types.controller.js';
import { TicketCategoriesService } from './application/ticket-categories.service.js';
import { TicketTypesService } from './application/ticket-types.service.js';
import { TicketCategoriesRepository } from './infrastructure/ticket-categories.repository.js';
import { TicketTypesRepository } from './infrastructure/ticket-types.repository.js';

@Module({
  imports: [EventsModule, InventoryModule],
  controllers: [TicketCategoriesController, TicketTypesController],
  providers: [
    TicketCategoriesRepository,
    TicketCategoriesService,
    TicketTypesRepository,
    TicketTypesService,
  ],
})
export class CatalogModule {}
