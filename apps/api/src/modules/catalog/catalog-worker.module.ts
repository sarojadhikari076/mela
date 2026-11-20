import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { DiscoveryWorkerModule } from '../discovery/index.js';
import { EventsWorkerModule } from '../events/index.js';
import { InventoryWorkerModule } from '../inventory/index.js';
import { MediaModule } from '../media/index.js';
import { PaymentsWorkerModule } from '../payments/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';
import { RefundsWorkerModule } from '../refunds/index.js';

import { BasketService } from './application/basket.service.js';
import { CatalogSnapshots } from './application/catalog-snapshots.js';
import { EventLifecycleService } from './application/event-lifecycle.service.js';
import { PublicEventPrices } from './application/public-event-prices.js';
import {
  PUBLIC_EVENT_PRICES_QUEUE,
  PublicEventPricesProcessor,
} from './application/public-event-prices.processor.js';
import { PublicEventsService } from './application/public-events.service.js';
import {
  PUBLISH_SCHEDULED_QUEUE,
  PublishScheduledEventsProcessor,
} from './application/publish-scheduled-events.processor.js';
import { ScheduledPublisher } from './application/scheduled-publisher.js';
import { TicketCategoriesService } from './application/ticket-categories.service.js';
import { TicketTypesService } from './application/ticket-types.service.js';
import { OptionGroupsRepository } from './infrastructure/option-groups.repository.js';
import { TicketCategoriesRepository } from './infrastructure/ticket-categories.repository.js';
import { TicketTypesRepository } from './infrastructure/ticket-types.repository.js';

/** The worker's side of catalog. It has no controllers, so no HTTP code loads here. */
@Module({
  imports: [
    DiscoveryWorkerModule,
    EventsWorkerModule,
    InventoryWorkerModule,
    MediaModule,
    PaymentsWorkerModule,
    PlatformSettingsModule,
    RefundsWorkerModule,
    BullModule.registerQueue({ name: PUBLISH_SCHEDULED_QUEUE }),
    BullModule.registerQueue({ name: PUBLIC_EVENT_PRICES_QUEUE }),
  ],
  providers: [
    BasketService,
    CatalogSnapshots,
    EventLifecycleService,
    OptionGroupsRepository,
    PublicEventPrices,
    PublicEventPricesProcessor,
    PublicEventsService,
    PublishScheduledEventsProcessor,
    ScheduledPublisher,
    TicketCategoriesRepository,
    TicketCategoriesService,
    TicketTypesRepository,
    TicketTypesService,
  ],
  // A palace family's passes, which the worker issues as a booking changes (decision 934).
  exports: [BasketService, TicketCategoriesService, TicketTypesService],
})
export class CatalogWorkerModule {}
