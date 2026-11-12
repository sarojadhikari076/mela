import { Module } from '@nestjs/common';

import { DiscoveryWorkerModule } from '../discovery/index.js';
import { MediaModule } from '../media/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';

import { EventTransitions } from './application/event-transitions.service.js';
import { EventsService } from './application/events.service.js';
import { EventsRepository } from './infrastructure/events.repository.js';
import { PublicEventsRepository } from './infrastructure/public-events.repository.js';

/** The worker's side of events. It has no controllers, so no HTTP code loads here. */
@Module({
  imports: [DiscoveryWorkerModule, MediaModule, PlatformSettingsModule],
  providers: [EventsRepository, PublicEventsRepository, EventTransitions, EventsService],
  exports: [EventsService],
})
export class EventsWorkerModule {}
