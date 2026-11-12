import type { Feature, FeatureMap } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { FeatureOffError } from '../domain/feature-off-error.js';
import { resolveFeatures } from '../domain/features.js';

import { OrganizationPolicies } from './organization-policies.js';
import { PlatformSettings } from './platform-settings.js';

/**
 * What Mela has switched on for an organisation (decisions 493 and 498), from the cached policy and
 * settings, so asking on every request costs no statement once warm.
 */
@Injectable()
export class FeatureGate {
  constructor(
    private readonly policies: OrganizationPolicies,
    private readonly settings: PlatformSettings,
  ) {}

  async featuresFor(organizationId: string): Promise<FeatureMap> {
    const [{ featureOverrides }, platform] = await Promise.all([
      this.policies.policyFor(organizationId),
      this.settings.get('features'),
    ]);

    return resolveFeatures(featureOverrides, platform);
  }

  async isOn(organizationId: string, feature: Feature): Promise<boolean> {
    return (await this.featuresFor(organizationId))[feature];
  }

  async assertOn(organizationId: string, feature: Feature): Promise<void> {
    if (!(await this.isOn(organizationId, feature))) {
      throw new FeatureOffError(feature);
    }
  }
}
