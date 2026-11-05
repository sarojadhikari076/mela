import { Module } from '@nestjs/common';

import { HealthModule } from '../../core/health/health.module.js';
import { EventsModule } from '../events/index.js';
import { IdentityModule } from '../identity/index.js';
import { OrganizationsModule } from '../organizations/index.js';

import {
  PlatformController,
  PlatformEventsController,
  PlatformOrganizationsController,
  PlatformUsersController,
} from './api/platform.controllers.js';
import { PlatformActionsService } from './application/platform-actions.service.js';
import { PlatformReadService } from './application/platform-read.service.js';
import { PlatformSystemService } from './application/platform-system.service.js';
import { PlatformAuditRepository } from './infrastructure/platform-audit.repository.js';
import { PlatformReadRepository } from './infrastructure/platform-read.repository.js';

/** TicketPulse's back office: the routes under /v1/platform, for its own staff only. */
@Module({
  imports: [HealthModule, IdentityModule, OrganizationsModule, EventsModule],
  controllers: [
    PlatformController,
    PlatformOrganizationsController,
    PlatformEventsController,
    PlatformUsersController,
  ],
  providers: [
    PlatformReadRepository,
    PlatformAuditRepository,
    PlatformReadService,
    PlatformActionsService,
    PlatformSystemService,
  ],
})
export class PlatformAdminModule {}
