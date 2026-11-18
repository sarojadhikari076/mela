import type { OrganizationReadiness } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { OrganizationNotFoundError } from '../domain/organization-errors.js';
import { readinessFor } from '../domain/readiness.js';
import { ReadinessReadModel } from '../infrastructure/readiness.read-model.js';

import { OrganizationsService } from './organizations.service.js';

/** The one readiness source the home card and an event's checklist both read (decision 765). */
@Injectable()
export class ReadinessService {
  constructor(
    private readonly organizations: OrganizationsService,
    private readonly readModel: ReadinessReadModel,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  async readiness(userId: string): Promise<OrganizationReadiness> {
    const { organizationId } = this.tenant;
    // Staff viewing as the organiser see it as an owner would (decision 499).
    const membership =
      (await this.organizations.findMembership(organizationId, userId)) ??
      (await this.organizations.viewerMembership(organizationId));

    if (!membership) {
      throw new OrganizationNotFoundError();
    }

    const facts = await this.readModel.read(organizationId, userId);

    return readinessFor({
      ...facts,
      offers: membership.offers,
      currency: membership.currency,
      role: membership.role,
      features: membership.features,
    });
  }

  async setHidden(userId: string, hidden: boolean): Promise<OrganizationReadiness> {
    await this.readModel.setHidden(
      this.tenant.organizationId,
      userId,
      hidden ? this.clock.now() : null,
    );

    return this.readiness(userId);
  }
}
