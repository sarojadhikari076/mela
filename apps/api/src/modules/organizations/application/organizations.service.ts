import type {
  OrganizationProfile,
  OrganizationRole,
  CreateOrganizationInput,
  ListMembersQuery,
  MemberList,
  Membership,
  Organization,
  UpdateOrganizationInput,
  UpdateMemberRoleInput,
  VatSettings,
} from '@mela/contracts';
import {
  canGrantRole,
  canManageMember,
  hasCurrentTerms,
  isUuid,
  vatSettingsFor,
} from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';
import { ZodValidationException } from 'nestjs-zod';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { pageWindow, toPage } from '#core/http/pagination.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { SignInMethodPolicy, UserDirectory } from '../../identity/index.js';
import { FeatureGate, OrganizationLimits } from '../../platform-settings/index.js';
import {
  MemberNotFoundError,
  OrganizationNotFoundError,
  RoleNotAllowedError,
  TicketsStillSellingError,
} from '../domain/organization-errors.js';
import { dropsTickets, settingChanges } from '../domain/setting-changes.js';
import { MembersRepository } from '../infrastructure/members.repository.js';
import {
  OrganizationsRepository,
  type MembershipRow,
} from '../infrastructure/organizations.repository.js';
import { writeMemberRemoved, writeMemberRoleChanged } from '../infrastructure/team-notices.js';

/** Who answers for an organisation. Finance and the event-scoped roles are not told. */
const RESPONSIBLE: readonly OrganizationRole[] = ['owner', 'admin'];

type AuditedVatArgs = { vatNumber: string | null; vatRateBp: number };

/** "Not registered" rather than an empty cell, because an audit entry is read by a person. */
function auditedVat({ vatNumber, vatRateBp }: AuditedVatArgs) {
  return { vatNumber: vatNumber ?? 'Not registered', vatRateBp: String(vatRateBp) };
}

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizations: OrganizationsRepository,
    private readonly members: MembersRepository,
    private readonly users: UserDirectory,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly limits: OrganizationLimits,
    private readonly features: FeatureGate,
    private readonly clock: Clock,
    private readonly signIn: SignInMethodPolicy,
  ) {}

  /**
   * Decision 496: within how many organisations one account may belong to. Its owner must be able
   * to sign in again, with more than a code (decision 1058).
   */
  async create(input: CreateOrganizationInput, ownerId: string): Promise<Organization> {
    await this.signIn.assertLasting(ownerId);

    const max = await this.limits.accountLimit();

    return this.organizations.createWithOwner(input, ownerId, {
      beforeCreate: (transaction) =>
        this.limits.assertAccountRoom(transaction, ownerId, max, () =>
          transaction.member.count({ where: { userId: ownerId } }),
        ),
      afterCreate: (transaction, created) => this.recordTerms(transaction, created),
    });
  }

  /** An owner or admin accepting the terms now in force, once they have changed (decision 762). */
  async acceptTerms(userId: string): Promise<Organization> {
    const current = await this.current();

    if (hasCurrentTerms(current.termsVersion)) {
      return current;
    }

    return this.prisma.$transaction(async (transaction) => {
      const accepted = await this.organizations.acceptTerms(transaction, current.id, userId);

      await this.recordTerms(transaction, accepted);

      return accepted;
    });
  }

  private recordTerms(transaction: Prisma.TransactionClient, organization: Organization) {
    return this.audit.record(transaction, {
      organizationId: organization.id,
      action: 'ORGANISER_TERMS_ACCEPTED',
      targetId: organization.id,
      targetLabel: organization.name,
      after: { termsVersion: organization.termsVersion ?? '' },
    });
  }

  /** With what Mela has switched on for each, so the dashboard hides what is off (decision 498). */
  async listMemberships(userId: string): Promise<Membership[]> {
    return Promise.all(
      (await this.organizations.listMemberships(userId)).map((row) => this.withFeatures(row)),
    );
  }

  async findMembership(organizationId: string, userId: string): Promise<Membership | null> {
    const row = await this.organizations.findMembership(organizationId, userId);

    return row && this.withFeatures(row);
  }

  /** What a member of staff viewing the organisation is shown it as (decision 499). */
  async viewerMembership(organizationId: string): Promise<Membership | null> {
    const row = await this.organizations.findAsViewer(organizationId);

    return row && this.withFeatures(row);
  }

  private async withFeatures(row: MembershipRow): Promise<Membership> {
    return { ...row, features: await this.features.featuresFor(row.id) };
  }

  async current(): Promise<Organization> {
    const organization = await this.organizations.findById(this.tenant.organizationId);

    if (!organization) {
      throw new OrganizationNotFoundError();
    }

    return organization;
  }

  profile(): Promise<OrganizationProfile> {
    return this.organizations.findProfile(this.tenant.organizationId);
  }

  async setProfile(profile: OrganizationProfile): Promise<OrganizationProfile> {
    await this.organizations.setProfile(this.tenant.organizationId, profile);

    return profile;
  }

  vatSettings(): Promise<VatSettings> {
    return this.organizations.findVatSettings(this.tenant.organizationId);
  }

  /**
   * Under the row lock, so parallel saves can't each record the same "before". Held to the
   * organisation's own country's rules (decision 467): a PAN and 13% in Nepal, a VAT number in
   * the UK.
   */
  async setVatSettings(input: VatSettings): Promise<VatSettings> {
    const { organizationId } = this.tenant;

    return this.prisma.$transaction(async (transaction) => {
      const before = await this.organizations.lockVatSettings(transaction, organizationId);
      const checked = vatSettingsFor(before.currency).safeParse(input);

      if (!checked.success) {
        throw new ZodValidationException(checked.error);
      }

      const settings = checked.data;

      if (
        before.settings.vatNumber === settings.vatNumber &&
        before.settings.vatRateBp === settings.vatRateBp
      ) {
        return settings;
      }

      await this.organizations.setVatSettings(transaction, organizationId, settings);
      await this.audit.record(transaction, {
        organizationId,
        action: 'VAT_SETTINGS_CHANGED',
        targetId: organizationId,
        targetLabel: before.name,
        before: auditedVat(before.settings),
        after: auditedVat(settings),
      });

      return settings;
    });
  }

  /**
   * The organisation's name is on every email, every PDF ticket and every event page, its brand
   * colour is on every page a buyer sees, its currency is what every new event sells in, and what it
   * offers decides its menus, so each is recorded like a settings change and the slug is
   * deliberately left alone. Saving a field at the value it already has is not a change, so it
   * leaves no entry in the log.
   */
  async update(changes: UpdateOrganizationInput): Promise<Organization> {
    const { organizationId } = this.tenant;

    return this.prisma.$transaction(async (transaction) => {
      const before = await this.organizations.lockSettings(transaction, organizationId);

      // Under the row lock, so an event can't be published between the check and the change.
      if (
        dropsTickets(changes, before) &&
        (await this.organizations.hasEventsToCome(transaction, organizationId, this.clock.now()))
      ) {
        throw new TicketsStillSellingError();
      }

      const after = await this.organizations.update(transaction, organizationId, changes);

      for (const change of settingChanges(changes, before, after)) {
        await this.audit.record(transaction, {
          organizationId,
          targetId: organizationId,
          targetLabel: after.name,
          ...change,
        });
      }

      return after;
    });
  }

  /** Nobody can reach themselves through this: owners aren't managed, and admins can't manage admins. */
  private async manageable(memberId: string, actorId: string) {
    const { organizationId } = this.tenant;
    const member = isUuid(memberId)
      ? await this.members.findMember(organizationId, memberId)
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

    if (member.role === role) {
      return;
    }

    const { organizationId } = this.tenant;

    await this.prisma.$transaction(async (transaction) => {
      if (!(await this.members.setMemberRole(transaction, organizationId, member, role))) {
        return;
      }

      await this.audit.record(transaction, {
        organizationId,
        action: 'MEMBER_ROLE_CHANGED',
        targetId: member.id,
        targetLabel: name,
        before: { role: member.role },
        after: { role },
      });
      await writeMemberRoleChanged(transaction, {
        organizationId,
        userId: member.userId,
        before: member.role,
        after: role,
        actorName: this.audit.actorName,
      });
    });
  }

  async removeMember(memberId: string, actorId: string): Promise<void> {
    const { member, name } = await this.manageable(memberId, actorId);
    const { organizationId } = this.tenant;

    await this.prisma.$transaction(async (transaction) => {
      const userId = await this.members.removeMember(transaction, organizationId, member);

      if (userId === null) {
        return;
      }

      await this.audit.record(transaction, {
        organizationId,
        action: 'MEMBER_REMOVED',
        targetId: member.id,
        targetLabel: name,
        before: { role: member.role },
      });
      await writeMemberRemoved(transaction, {
        organizationId,
        userId,
        actorName: this.audit.actorName,
      });
    });
  }

  /** Someone on this team, with their role and name, or null. */
  async findTeamMember(
    userId: string,
  ): Promise<{ userId: string; name: string; role: OrganizationRole } | null> {
    const role = await this.organizations.findRole(this.tenant.organizationId, userId);
    const user = role ? (await this.users.findByIds([userId])).get(userId) : undefined;

    return role && user ? { userId, name: user.name, role } : null;
  }

  /** Everyone holding one of these roles, by name, for choosing who does something. */
  async listTeam(
    roles: readonly OrganizationRole[],
  ): Promise<{ userId: string; name: string; role: OrganizationRole }[]> {
    const members = (await this.members.listMembers(this.tenant.organizationId)).filter(
      ({ role }) => roles.includes(role),
    );
    const users = await this.users.findByIds(members.map(({ userId }) => userId));

    return members
      .flatMap(({ userId, role }) => {
        const user = users.get(userId);

        return user ? [{ userId, name: user.name, role }] : [];
      })
      .sort((first, second) => first.name.localeCompare(second.name));
  }

  /** Filtered here, because names live with identity and a team is only ever a few rows. */
  async listMembers(query: ListMembersQuery): Promise<MemberList> {
    const { q, role: wanted } = query;
    const members = await this.members.listMembers(this.tenant.organizationId);
    const users = await this.users.findByIds(members.map(({ userId }) => userId));
    const words = q?.toLowerCase().split(/\s+/).filter(Boolean) ?? [];
    const matching = members.flatMap(({ id, userId, role, joinedAt }) => {
      const user = users.get(userId);
      const searched = `${user?.name ?? ''} ${user?.email ?? ''}`.toLowerCase();

      return user &&
        (wanted === undefined || role === wanted) &&
        words.every((word) => searched.includes(word))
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
    const { skip, take } = pageWindow(query);

    return toPage(matching.slice(skip, skip + take), matching.length, query);
  }

  /**
   * Who speaks for an organisation, for a notice that is about the organisation rather than about
   * one person: the owner and the admins. Mela staff use this to tell a team that their
   * organisation was suspended or an event taken down (doc 18, Phase 7 item 6), so it takes the
   * id rather than reading the tenant context — staff are not a member of it.
   */
  async listResponsible(organizationId: string): Promise<string[]> {
    const members = await this.members.listMembers(organizationId);

    return members.filter(({ role }) => RESPONSIBLE.includes(role)).map(({ userId }) => userId);
  }

  /** Mela staff only. See `OrganizationsRepository.setSuspension`. */
  setSuspension(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    reason: string | null,
  ) {
    return this.organizations.setSuspension(transaction, organizationId, reason);
  }
}
