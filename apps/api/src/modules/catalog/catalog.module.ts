import { Module } from '@nestjs/common';

import { EventsModule } from '../events/index.js';
import { InventoryModule } from '../inventory/index.js';
import { AttentionController } from './api/attention.controller.js';
import { TicketCategoriesController } from './api/ticket-categories.controller.js';
import { TicketTypesController } from './api/ticket-types.controller.js';
import { AttentionService } from './application/attention.service.js';
import { TicketCategoriesService } from './application/ticket-categories.service.js';
import { TicketTypesService } from './application/ticket-types.service.js';
import { TicketCategoriesRepository } from './infrastructure/ticket-categories.repository.js';
import { TicketTypesRepository } from './infrastructure/ticket-types.repository.js';

@Module({
  imports: [EventsModule, InventoryModule],
  controllers: [AttentionController, TicketCategoriesController, TicketTypesController],
  providers: [
    AttentionService,
    TicketCategoriesRepository,
    TicketCategoriesService,
    TicketTypesRepository,
    TicketTypesService,
  ],
})
export class CatalogModule {}
