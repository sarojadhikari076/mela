import { Module } from '@nestjs/common';

import { HealthModule } from '#core/health/health.module.js';

import { EventsModule } from '../events/index.js';
import { IdentityModule } from '../identity/index.js';
import { OrganizationsModule } from '../organizations/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';

import {
  PlatformAnnouncementsController,
  PlatformOrganizationPolicyController,
  PlatformSettingsController,
  PlatformViewController,
} from './api/platform-policy.controllers.js';
import {
  PlatformController,
  PlatformEventsController,
  PlatformOrganizationsController,
  PlatformUsersController,
} from './api/platform.controllers.js';
import { PlatformActionsService } from './application/platform-actions.service.js';
import { PlatformAnnouncementsService } from './application/platform-announcements.service.js';
import { PlatformPolicyActionsService } from './application/platform-policy-actions.service.js';
import { PlatformPolicyReadService } from './application/platform-policy-read.service.js';
import { PlatformReadService } from './application/platform-read.service.js';
import { PlatformSystemService } from './application/platform-system.service.js';
import { PlatformViewService } from './application/platform-view.service.js';
import { PlatformAuditRepository } from './infrastructure/platform-audit.repository.js';
import { PlatformOrganizationsRepository } from './infrastructure/platform-organizations.repository.js';
import { PlatformOverviewRepository } from './infrastructure/platform-overview.repository.js';
import { PlatformPeopleRepository } from './infrastructure/platform-people.repository.js';

/** Mela's back office: the routes under /v1/platform, for its own staff only. */
@Module({
  imports: [
    HealthModule,
    IdentityModule,
    OrganizationsModule,
    EventsModule,
    PlatformSettingsModule,
  ],
  controllers: [
    PlatformController,
    PlatformOrganizationsController,
    PlatformEventsController,
    PlatformUsersController,
    PlatformSettingsController,
    PlatformOrganizationPolicyController,
    PlatformViewController,
    PlatformAnnouncementsController,
  ],
  providers: [
    PlatformOrganizationsRepository,
    PlatformOverviewRepository,
    PlatformPeopleRepository,
    PlatformAuditRepository,
    PlatformReadService,
    PlatformActionsService,
    PlatformSystemService,
    PlatformPolicyActionsService,
    PlatformPolicyReadService,
    PlatformViewService,
    PlatformAnnouncementsService,
  ],
})
export class PlatformAdminModule {}
