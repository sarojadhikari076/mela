import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';

import { AnnouncementsController } from './api/announcements.controller.js';
import { AppVersionsController } from './api/app-versions.controller.js';
import { OrganizationPlanController, PublicFeesController } from './api/fees.controller.js';
import { StaffViewPages } from './api/staff-view-pages.interceptor.js';
import { Announcements } from './application/announcements.js';
import { FeatureGate } from './application/feature-gate.js';
import { OrganizationLimits } from './application/organization-limits.js';
import { OrganizationPolicies } from './application/organization-policies.js';
import { PlatformSettings } from './application/platform-settings.js';
import { PublicFeesService } from './application/public-fees.js';
import { SaaitDates } from './application/saait-dates.js';
import { SettingsChanges } from './application/settings-changes.js';
import { ViewGrants } from './application/view-grants.js';
import { AnnouncementsRepository } from './infrastructure/announcements.repository.js';
import { OrganizationPolicyRepository } from './infrastructure/organization-policy.repository.js';
import { PlatformSettingsRepository } from './infrastructure/platform-settings.repository.js';
import { SaaitDatesRepository } from './infrastructure/saait-dates.repository.js';
import { ViewGrantsRepository } from './infrastructure/view-grants.repository.js';

const PROVIDERS = [
  SettingsChanges,
  PlatformSettings,
  OrganizationPolicies,
  OrganizationLimits,
  FeatureGate,
  PlatformSettingsRepository,
  OrganizationPolicyRepository,
  ViewGrants,
  ViewGrantsRepository,
  AnnouncementsRepository,
  SaaitDatesRepository,
  SaaitDates,
];

/**
 * Mela's settings and each organisation's terms, read by every module that prices, limits or
 * switches something off (decisions 490 to 497), in the API and the worker alike. It has no
 * routes, so both load the one module and share one cache. Staff change them through
 * `platform-admin`.
 */
@Module({ providers: PROVIDERS, exports: PROVIDERS })
export class PlatformSettingsModule {}

/** The routes: Mela's public fees, and an organisation's own plan. The API alone loads these. */
@Module({
  imports: [PlatformSettingsModule],
  controllers: [
    PublicFeesController,
    OrganizationPlanController,
    AnnouncementsController,
    AppVersionsController,
  ],
  providers: [
    PublicFeesService,
    Announcements,
    { provide: APP_INTERCEPTOR, useClass: StaffViewPages },
  ],
})
export class PlatformSettingsHttpModule {}
