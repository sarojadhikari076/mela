import { Module } from '@nestjs/common';

import { CoreModule } from './core/core.module.js';
import { HeartbeatWorkerModule } from './core/heartbeat/heartbeat-worker.module.js';
import { OutboxWorkerModule } from './core/outbox/outbox-worker.module.js';
import { InventoryWorkerModule } from './modules/inventory/index.js';
import { OrganizationsWorkerModule } from './modules/organizations/index.js';

@Module({
  imports: [
    CoreModule,
    HeartbeatWorkerModule,
    OutboxWorkerModule,
    InventoryWorkerModule,
    OrganizationsWorkerModule,
  ],
})
export class WorkerAppModule {}
