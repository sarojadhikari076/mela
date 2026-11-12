import { Module } from '@nestjs/common';

import { DiscoveryModule } from '../discovery/index.js';
import { MediaModule } from '../media/index.js';
import { OrganizationsModule } from '../organizations/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';

import { EventImagesController } from './api/event-images.controller.js';
import { EventsController } from './api/events.controller.js';
import { EventCreation } from './application/event-creation.service.js';
import { EventTransitions } from './application/event-transitions.service.js';
import { EventUsage } from './application/event-usage.js';
import { EventsService } from './application/events.service.js';
import { EventsRepository } from './infrastructure/events.repository.js';
import { PublicEventsRepository } from './infrastructure/public-events.repository.js';

@Module({
  imports: [DiscoveryModule, MediaModule, OrganizationsModule, PlatformSettingsModule],
  controllers: [EventImagesController, EventsController],
  providers: [
    EventsRepository,
    PublicEventsRepository,
    EventTransitions,
    EventsService,
    EventCreation,
    EventUsage,
  ],
  exports: [EventsService],
})
export class EventsModule {}
