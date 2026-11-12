import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { EventsWorkerModule } from '../events/index.js';
import { InventoryWorkerModule } from '../inventory/index.js';
import { MediaModule } from '../media/index.js';
import { PaymentsWorkerModule } from '../payments/index.js';
import { PlatformSettingsWorkerModule } from '../platform-settings/index.js';

import { CatalogSnapshots } from './application/catalog-snapshots.js';
import { EventLifecycleService } from './application/event-lifecycle.service.js';
import {
  PUBLISH_SCHEDULED_QUEUE,
  PublishScheduledEventsProcessor,
} from './application/publish-scheduled-events.processor.js';
import { ScheduledPublisher } from './application/scheduled-publisher.js';
import { TicketTypesService } from './application/ticket-types.service.js';
import { OptionGroupsRepository } from './infrastructure/option-groups.repository.js';
import { TicketTypesRepository } from './infrastructure/ticket-types.repository.js';

/** The worker's side of catalog. It has no controllers, so no HTTP code loads here. */
@Module({
  imports: [
    EventsWorkerModule,
    InventoryWorkerModule,
    MediaModule,
    PaymentsWorkerModule,
    PlatformSettingsWorkerModule,
    BullModule.registerQueue({ name: PUBLISH_SCHEDULED_QUEUE }),
  ],
  providers: [
    CatalogSnapshots,
    EventLifecycleService,
    OptionGroupsRepository,
    PublishScheduledEventsProcessor,
    ScheduledPublisher,
    TicketTypesRepository,
    TicketTypesService,
  ],
})
export class CatalogWorkerModule {}
