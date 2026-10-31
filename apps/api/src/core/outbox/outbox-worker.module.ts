import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { DomainEventsProcessor } from './domain-events.processor.js';
import { DOMAIN_EVENTS_QUEUE, OUTBOX_RELAY_QUEUE } from './outbox.constants.js';
import { OutboxRelayProcessor } from './outbox-relay.processor.js';
import { OutboxRelay } from './outbox-relay.service.js';

@Module({
  imports: [
    BullModule.registerQueue({ name: DOMAIN_EVENTS_QUEUE }),
    BullModule.registerQueue({ name: OUTBOX_RELAY_QUEUE }),
  ],
  providers: [OutboxRelay, OutboxRelayProcessor, DomainEventsProcessor],
})
export class OutboxWorkerModule {}
