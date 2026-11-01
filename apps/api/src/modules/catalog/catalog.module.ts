import { Module } from '@nestjs/common';

import { EventsModule } from '../events/index.js';
import { InventoryModule } from '../inventory/index.js';
import { MediaModule } from '../media/index.js';
import { AttentionController } from './api/attention.controller.js';
import { EventLifecycleController } from './api/event-lifecycle.controller.js';
import { OptionGroupsController } from './api/option-groups.controller.js';
import { TicketCategoriesController } from './api/ticket-categories.controller.js';
import { TicketTypesController } from './api/ticket-types.controller.js';
import { AttentionService } from './application/attention.service.js';
import { EventLifecycleService } from './application/event-lifecycle.service.js';
import { OptionGroupsService } from './application/option-groups.service.js';
import { TicketCategoriesService } from './application/ticket-categories.service.js';
import { TicketTypesService } from './application/ticket-types.service.js';
import { OptionGroupsRepository } from './infrastructure/option-groups.repository.js';
import { TicketCategoriesRepository } from './infrastructure/ticket-categories.repository.js';
import { TicketTypesRepository } from './infrastructure/ticket-types.repository.js';

@Module({
  imports: [EventsModule, InventoryModule, MediaModule],
  controllers: [
    AttentionController,
    EventLifecycleController,
    OptionGroupsController,
    TicketCategoriesController,
    TicketTypesController,
  ],
  providers: [
    AttentionService,
    EventLifecycleService,
    OptionGroupsRepository,
    OptionGroupsService,
    TicketCategoriesRepository,
    TicketCategoriesService,
    TicketTypesRepository,
    TicketTypesService,
  ],
})
export class CatalogModule {}
