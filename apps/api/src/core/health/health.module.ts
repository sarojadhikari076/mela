import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { HEARTBEAT_QUEUE } from '../heartbeat/heartbeat.constants.js';

import { HealthController } from './health.controller.js';
import { HealthService } from './health.service.js';

@Module({
  imports: [BullModule.registerQueue({ name: HEARTBEAT_QUEUE })],
  controllers: [HealthController],
  providers: [HealthService],
  exports: [HealthService],
})
export class HealthModule {}
