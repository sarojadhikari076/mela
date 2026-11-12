import type { PlatformOrganizationPolicy } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import {
  FeatureGate,
  OrganizationLimits,
  OrganizationPolicies,
  OrganizationPolicyRepository,
  overrideState,
} from '../../platform-settings/index.js';
import { PlatformTargetNotFoundError } from '../domain/platform-errors.js';

/** The console's Policy panel: an organisation's terms, as stored and as they resolve now. */
@Injectable()
export class PlatformPolicyReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policies: OrganizationPolicies,
    private readonly limits: OrganizationLimits,
    private readonly gate: FeatureGate,
    private readonly store: OrganizationPolicyRepository,
    private readonly clock: Clock,
  ) {}

  async describe(organizationId: string): Promise<PlatformOrganizationPolicy> {
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { id: true },
    });

    if (!organization) {
      throw new PlatformTargetNotFoundError();
    }

    // Read fresh rather than cached, because staff look here right after changing something.
    const [row, overrides] = await Promise.all([
      this.store.find(organizationId),
      this.store.allOverrides(organizationId),
    ]);
    const [fees, payoutHoldDays, limits, features] = await Promise.all([
      this.policies.effectiveFees(organizationId),
      this.policies.payoutHoldDaysFor(organizationId),
      this.limits.usage(organizationId),
      this.gate.featuresFor(organizationId),
    ]);
    const now = this.clock.now();

    return {
      policy: this.policies.toPolicy(row),
      fees,
      payoutHoldDays,
      limits,
      features,
      feeOverrides: overrides.map(({ validFrom, validTo, createdAt, ...override }) => ({
        ...override,
        currency: override.currency as PlatformOrganizationPolicy['fees'][number]['currency'],
        validFrom: validFrom.toISOString(),
        validTo: validTo?.toISOString() ?? null,
        createdAt: createdAt.toISOString(),
        state: overrideState({ validFrom, validTo }, now),
      })),
    };
  }
}
