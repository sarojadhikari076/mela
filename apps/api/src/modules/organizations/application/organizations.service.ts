import { Injectable } from '@nestjs/common';
import type {
  CreateOrganizationInput,
  Member,
  Membership,
  Organization,
} from '@ticketpulse/contracts';

import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { UserDirectory } from '../../identity/index.js';
import { OrganizationNotFoundError } from '../domain/organization-errors.js';
import { OrganizationsRepository } from '../infrastructure/organizations.repository.js';

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly organizations: OrganizationsRepository,
    private readonly users: UserDirectory,
    private readonly tenant: TenantContext,
  ) {}

  create(input: CreateOrganizationInput, ownerId: string): Promise<Organization> {
    return this.organizations.createWithOwner(input, ownerId);
  }

  listMemberships(userId: string): Promise<Membership[]> {
    return this.organizations.listMemberships(userId);
  }

  async current(): Promise<Organization> {
    const organization = await this.organizations.findById(this.tenant.organizationId);

    if (!organization) {
      throw new OrganizationNotFoundError();
    }

    return organization;
  }

  async listMembers(): Promise<Member[]> {
    const members = await this.organizations.listMembers(this.tenant.organizationId);
    const users = await this.users.findByIds(members.map(({ userId }) => userId));

    return members.flatMap(({ id, userId, role, joinedAt }) => {
      const user = users.get(userId);

      return user
        ? [
            {
              id,
              userId,
              role,
              name: user.name,
              email: user.email,
              joinedAt: joinedAt.toISOString(),
            },
          ]
        : [];
    });
  }
}
