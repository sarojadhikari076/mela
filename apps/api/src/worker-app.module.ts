import { Module } from '@nestjs/common';

import { CoreModule } from './core/core.module.js';
import { HeartbeatWorkerModule } from './core/heartbeat/heartbeat-worker.module.js';

@Module({
  imports: [CoreModule, HeartbeatWorkerModule],
})
export class WorkerAppModule {}
