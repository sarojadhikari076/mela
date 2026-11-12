import { Module } from '@nestjs/common';

import { OrganizationPlanController, PublicFeesController } from './api/fees.controller.js';
import { OrganizationPolicies } from './application/organization-policies.js';
import { PlatformSettings } from './application/platform-settings.js';
import { PublicFeesService } from './application/public-fees.js';
import { SettingsChanges } from './application/settings-changes.js';
import { OrganizationPolicyRepository } from './infrastructure/organization-policy.repository.js';
import { PlatformSettingsRepository } from './infrastructure/platform-settings.repository.js';

const PROVIDERS = [
  SettingsChanges,
  PlatformSettings,
  OrganizationPolicies,
  PlatformSettingsRepository,
  OrganizationPolicyRepository,
];

/**
 * Mela's settings and each organisation's terms, read by every module that prices, limits or
 * switches something off (decisions 490 to 495). Staff change them through `platform-admin`.
 */
@Module({
  controllers: [PublicFeesController, OrganizationPlanController],
  providers: [...PROVIDERS, PublicFeesService],
  exports: PROVIDERS,
})
export class PlatformSettingsModule {}

/** The same reads for the worker, which serves no routes. */
@Module({ providers: PROVIDERS, exports: PROVIDERS })
export class PlatformSettingsWorkerModule {}
