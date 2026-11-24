import { Module } from '@nestjs/common';

import { HealthModule } from '#core/health/health.module.js';

import { ComplaintsModule } from '../complaints/index.js';
import { DiscoveryModule } from '../discovery/index.js';
import { EventsModule } from '../events/index.js';
import { IdentityModule } from '../identity/index.js';
import { OrganizationsModule } from '../organizations/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';
import { VendorsModule } from '../vendors/index.js';

import { PlatformComplaintsController } from './api/platform-complaints.controller.js';
import { PlatformDiscoveryController } from './api/platform-discovery.controller.js';
import {
  PlatformAnnouncementsController,
  PlatformOrganizationPolicyController,
  PlatformSettingsController,
  PlatformViewController,
} from './api/platform-policy.controllers.js';
import { PlatformSaaitController } from './api/platform-saait.controller.js';
import { PlatformVendorInterestController } from './api/platform-vendor-interest.controller.js';
import {
  PlatformController,
  PlatformEventsController,
  PlatformOrganizationsController,
  PlatformUsersController,
} from './api/platform.controllers.js';
import { PlatformActionsService } from './application/platform-actions.service.js';
import { PlatformAnnouncementsService } from './application/platform-announcements.service.js';
import { PlatformComplaintsService } from './application/platform-complaints.service.js';
import { PlatformDiscoveryService } from './application/platform-discovery.service.js';
import { PlatformPolicyActionsService } from './application/platform-policy-actions.service.js';
import { PlatformPolicyReadService } from './application/platform-policy-read.service.js';
import { PlatformReadService } from './application/platform-read.service.js';
import { PlatformSaaitService } from './application/platform-saait.service.js';
import { PlatformSystemService } from './application/platform-system.service.js';
import { PlatformVendorInterestService } from './application/platform-vendor-interest.service.js';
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
    DiscoveryModule,
    ComplaintsModule,
    VendorsModule,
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
    PlatformDiscoveryController,
    PlatformComplaintsController,
    PlatformVendorInterestController,
    PlatformSaaitController,
  ],
  providers: [
    PlatformOrganizationsRepository,
    PlatformOverviewRepository,
    PlatformPeopleRepository,
    PlatformAuditRepository,
    PlatformReadService,
    PlatformActionsService,
    PlatformDiscoveryService,
    PlatformSystemService,
    PlatformPolicyActionsService,
    PlatformPolicyReadService,
    PlatformViewService,
    PlatformAnnouncementsService,
    PlatformComplaintsService,
    PlatformVendorInterestService,
    PlatformSaaitService,
  ],
})
export class PlatformAdminModule {}
