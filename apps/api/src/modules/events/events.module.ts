import { Module } from '@nestjs/common';

import { EventsController } from './api/events.controller.js';
import { EventsService } from './application/events.service.js';
import { EventsRepository } from './infrastructure/events.repository.js';

@Module({
  controllers: [EventsController],
  providers: [EventsRepository, EventsService],
  exports: [EventsService],
})
export class EventsModule {}
