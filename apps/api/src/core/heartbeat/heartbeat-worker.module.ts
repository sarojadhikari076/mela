import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { HEARTBEAT_QUEUE } from './heartbeat.constants.js';
import { HeartbeatProcessor } from './heartbeat.processor.js';

@Module({
  imports: [BullModule.registerQueue({ name: HEARTBEAT_QUEUE })],
  providers: [HeartbeatProcessor],
})
export class HeartbeatWorkerModule {}
