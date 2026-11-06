import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { DomainEventRegistry } from './domain-event-registry.js';
import { DomainEventsProcessor } from './domain-events.processor.js';
import { OutboxRelayProcessor } from './outbox-relay.processor.js';
import { OutboxRelay } from './outbox-relay.service.js';
import { OutboxRetention } from './outbox-retention.service.js';
import { DOMAIN_EVENTS_QUEUE, OUTBOX_RELAY_QUEUE } from './outbox.constants.js';

@Module({
  imports: [
    BullModule.registerQueue({ name: DOMAIN_EVENTS_QUEUE }),
    BullModule.registerQueue({ name: OUTBOX_RELAY_QUEUE }),
  ],
  providers: [
    DomainEventRegistry,
    OutboxRelay,
    OutboxRelayProcessor,
    DomainEventsProcessor,
    OutboxRetention,
  ],
  exports: [DomainEventRegistry, OutboxRetention],
})
export class OutboxWorkerModule {}
