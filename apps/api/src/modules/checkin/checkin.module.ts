import { Module } from '@nestjs/common';

import { CatalogModule } from '../catalog/index.js';
import { EventsModule } from '../events/index.js';
import { OrdersModule } from '../orders/index.js';
import { OrganizationsModule } from '../organizations/index.js';
import { TicketKeys } from '../ticketing/index.js';

import { CheckinController } from './api/checkin.controller.js';
import { DoorController } from './api/door.controller.js';
import { Arrivals } from './application/arrivals.js';
import { CheckinService } from './application/checkin.service.js';
import { DoorEventsService } from './application/door-events.service.js';
import { GatesService } from './application/gates.service.js';
import { ManifestService } from './application/manifest.service.js';
import { ScanJudge } from './application/scan-judge.js';
import { StaffService } from './application/staff.service.js';
import { GatesRepository } from './infrastructure/gates.repository.js';
import { ScansRepository } from './infrastructure/scans.repository.js';

@Module({
  imports: [CatalogModule, EventsModule, OrdersModule, OrganizationsModule],
  controllers: [CheckinController, DoorController],
  providers: [
    Arrivals,
    CheckinService,
    ScanJudge,
    DoorEventsService,
    GatesRepository,
    GatesService,
    ManifestService,
    ScansRepository,
    StaffService,
    // The ticket keys, worked out from the environment here as in ticketing (decision 1060).
    TicketKeys,
  ],
  // How many the door let in, for a palace family's function (P2c).
  exports: [Arrivals],
})
export class CheckinModule {}
