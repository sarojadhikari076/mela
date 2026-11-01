import { Injectable } from '@nestjs/common';
import { canGrantRole, canManageMember } from '@ticketpulse/contracts';
import type {
  CreateOrganizationInput,
  Member,
  Membership,
  Organization,
  UpdateMemberRoleInput,
  VatSettings,
} from '@ticketpulse/contracts';

import { z } from 'zod';

import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { UserDirectory } from '../../identity/index.js';
import {
  MemberNotFoundError,
  OrganizationNotFoundError,
  RoleNotAllowedError,
} from '../domain/organization-errors.js';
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

  vatSettings(): Promise<VatSettings> {
    return this.organizations.findVatSettings(this.tenant.organizationId);
  }

  async setVatSettings(settings: VatSettings): Promise<VatSettings> {
    await this.organizations.setVatSettings(this.tenant.organizationId, settings);

    return settings;
  }

  /** Nobody can reach themselves through this: owners aren't managed, and admins can't manage admins. */
  private async manageable(memberId: string, actorId: string) {
    const { organizationId } = this.tenant;
    const member = z.uuid().safeParse(memberId).success
      ? await this.organizations.findMember(organizationId, memberId)
      : null;

    if (!member) {
      throw new MemberNotFoundError();
    }

    const actor = await this.organizations.findRole(organizationId, actorId);

    if (!actor || !canManageMember(actor, member.role)) {
      throw new RoleNotAllowedError();
    }

    const users = await this.users.findByIds([member.userId]);

    return { actor, member, name: users.get(member.userId)?.name ?? 'A former team member' };
  }

  async changeRole(memberId: string, { role }: UpdateMemberRoleInput, actorId: string) {
    const { actor, member, name } = await this.manageable(memberId, actorId);

    if (!canGrantRole(actor, role)) {
      throw new RoleNotAllowedError();
    }

    if (member.role !== role) {
      await this.organizations.setMemberRole(this.tenant.organizationId, member, role, name);
    }
  }

  async removeMember(memberId: string, actorId: string): Promise<void> {
    const { member, name } = await this.manageable(memberId, actorId);

    await this.organizations.removeMember(this.tenant.organizationId, member, name);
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
