import { Module } from '@nestjs/common';

import { SmsSender } from '#core/sms/sms-sender.js';

import { MediaModule } from '../media/index.js';
import { OrganizationsModule } from '../organizations/index.js';

import { EventImagesController } from './api/event-images.controller.js';
import { EventsController } from './api/events.controller.js';
import { EventCreation } from './application/event-creation.service.js';
import { EventTransitions } from './application/event-transitions.service.js';
import { EventsService } from './application/events.service.js';
import { EventsRepository } from './infrastructure/events.repository.js';
import { PublicEventsRepository } from './infrastructure/public-events.repository.js';

@Module({
  imports: [MediaModule, OrganizationsModule],
  controllers: [EventImagesController, EventsController],
  providers: [
    EventsRepository,
    PublicEventsRepository,
    EventTransitions,
    EventsService,
    EventCreation,
    SmsSender,
  ],
  exports: [EventsService],
})
export class EventsModule {}
