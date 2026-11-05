import { Module } from '@nestjs/common';

import { MediaModule } from '../media/index.js';

import { EventsService } from './application/events.service.js';
import { EventsRepository } from './infrastructure/events.repository.js';

/** The worker's side of events. It has no controllers, so no HTTP code loads here. */
@Module({
  imports: [MediaModule],
  providers: [EventsRepository, EventsService],
  exports: [EventsService],
})
export class EventsWorkerModule {}
