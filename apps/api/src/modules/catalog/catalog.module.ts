import { Module } from '@nestjs/common';

import { DiscoveryModule } from '../discovery/index.js';
import { EventsModule } from '../events/index.js';
import { InventoryModule } from '../inventory/index.js';
import { IssuesModule } from '../issues/index.js';
import { MediaModule } from '../media/index.js';
import { PaymentsModule } from '../payments/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';
import { PromotionsModule } from '../promotions/index.js';
import { RefundsModule } from '../refunds/index.js';

import { AttentionController } from './api/attention.controller.js';
import { EventLifecycleController } from './api/event-lifecycle.controller.js';
import { OptionGroupsController } from './api/option-groups.controller.js';
import { PublicEventsController } from './api/public-events.controller.js';
import { TicketCategoriesController } from './api/ticket-categories.controller.js';
import { TicketTypesController } from './api/ticket-types.controller.js';
import { AttentionService } from './application/attention.service.js';
import { BasketService } from './application/basket.service.js';
import { CatalogSnapshots } from './application/catalog-snapshots.js';
import { EventCopier } from './application/event-copier.service.js';
import { EventDuplicationService } from './application/event-duplication.service.js';
import { EventLifecycleService } from './application/event-lifecycle.service.js';
import { OptionGroupsService } from './application/option-groups.service.js';
import { PublicEventPrices } from './application/public-event-prices.js';
import { PublicEventsService } from './application/public-events.service.js';
import { ScheduledPublisher } from './application/scheduled-publisher.js';
import { TicketCategoriesService } from './application/ticket-categories.service.js';
import { TicketTypesService } from './application/ticket-types.service.js';
import { OptionGroupsRepository } from './infrastructure/option-groups.repository.js';
import { TicketCategoriesRepository } from './infrastructure/ticket-categories.repository.js';
import { TicketTypesRepository } from './infrastructure/ticket-types.repository.js';

@Module({
  imports: [
    DiscoveryModule,
    EventsModule,
    InventoryModule,
    IssuesModule,
    MediaModule,
    PaymentsModule,
    PlatformSettingsModule,
    PromotionsModule,
    RefundsModule,
  ],
  controllers: [
    AttentionController,
    EventLifecycleController,
    OptionGroupsController,
    PublicEventsController,
    TicketCategoriesController,
    TicketTypesController,
  ],
  exports: [BasketService, TicketCategoriesService, TicketTypesService],
  providers: [
    AttentionService,
    BasketService,
    CatalogSnapshots,
    EventCopier,
    EventDuplicationService,
    EventLifecycleService,
    OptionGroupsRepository,
    OptionGroupsService,
    PublicEventPrices,
    PublicEventsService,
    ScheduledPublisher,
    TicketCategoriesRepository,
    TicketCategoriesService,
    TicketTypesRepository,
    TicketTypesService,
  ],
})
export class CatalogModule {}
