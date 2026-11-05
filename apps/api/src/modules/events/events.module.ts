import { Module } from '@nestjs/common';

import { MediaModule } from '../media/index.js';

import { EventImagesController } from './api/event-images.controller.js';
import { EventsController } from './api/events.controller.js';
import { EventsService } from './application/events.service.js';
import { EventsRepository } from './infrastructure/events.repository.js';

@Module({
  imports: [MediaModule],
  controllers: [EventImagesController, EventsController],
  providers: [EventsRepository, EventsService],
  exports: [EventsService],
})
export class EventsModule {}
