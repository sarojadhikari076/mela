import { Injectable } from '@nestjs/common';
import {
  organizationRoleSchema,
  vatSettingsSchema,
  type CreateOrganizationInput,
  type Membership,
  type Organization,
  type OrganizationRole,
  type VatSettings,
} from '@ticketpulse/contracts';
import type { Prisma } from '@ticketpulse/db';

import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';

import { OrganizationSlugTakenError } from '../domain/organization-errors.js';

export type MemberRecord = { id: string; userId: string; role: OrganizationRole; joinedAt: Date };

/** The organisation's name and its VAT settings, read under the lock the change needs. */
export type VatSettingsBefore = { name: string; settings: VatSettings };

const ORGANIZATION_WITH_SUSPENSION = {
  id: true,
  name: true,
  slug: true,
  suspendedAt: true,
  suspendedReason: true,
} as const;

type ToMembershipArgs = {
  id: string;
  name: string;
  slug: string;
  suspendedAt: Date | null;
  suspendedReason: string | null;
};

function toMembership(organization: ToMembershipArgs, role: string): Membership {
  const { id, name, slug, suspendedAt, suspendedReason } = organization;

  return {
    id,
    name,
    slug,
    role: organizationRoleSchema.parse(role),
    suspension: suspendedAt
      ? { at: suspendedAt.toISOString(), reason: suspendedReason ?? '' }
      : null,
  };
}

@Injectable()
export class OrganizationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createWithOwner(input: CreateOrganizationInput, ownerId: string): Promise<Organization> {
    try {
      const { id, name, slug } = await this.prisma.organization.create({
        data: { ...input, members: { create: { userId: ownerId, role: 'owner' } } },
      });

      return { id, name, slug };
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new OrganizationSlugTakenError();
      }

      throw error;
    }
  }

  async findRole(organizationId: string, userId: string): Promise<OrganizationRole | null> {
    const member = await this.prisma.member.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
      select: { role: true },
    });

    return member && organizationRoleSchema.parse(member.role);
  }

  /** The role, and whether TicketPulse has suspended the organisation, for the policy guard. */
  async findAccess(
    organizationId: string,
    userId: string,
  ): Promise<{ role: OrganizationRole; isSuspended: boolean } | null> {
    const member = await this.prisma.member.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
      select: { role: true, organization: { select: { suspendedAt: true } } },
    });

    return (
      member && {
        role: organizationRoleSchema.parse(member.role),
        isSuspended: member.organization.suspendedAt !== null,
      }
    );
  }

  async listMemberships(userId: string): Promise<Membership[]> {
    const members = await this.prisma.member.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: { role: true, organization: { select: ORGANIZATION_WITH_SUSPENSION } },
    });

    return members.map(({ role, organization }) => toMembership(organization, role));
  }

  async findMembership(organizationId: string, userId: string): Promise<Membership | null> {
    const member = await this.prisma.member.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
      select: { role: true, organization: { select: ORGANIZATION_WITH_SUSPENSION } },
    });

    return member && toMembership(member.organization, member.role);
  }

  /**
   * For TicketPulse staff: a reason suspends, and null reinstates. In their transaction, so the
   * platform log is written with it. Null if there's no such organisation.
   */
  async setSuspension(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    reason: string | null,
  ): Promise<{ name: string; wasSuspended: boolean } | null> {
    const organization = await transaction.organization.findUnique({
      where: { id: organizationId },
      select: { name: true, suspendedAt: true },
    });

    if (!organization) {
      return null;
    }

    await transaction.organization.update({
      where: { id: organizationId },
      data: reason
        ? { suspendedAt: organization.suspendedAt ?? new Date(), suspendedReason: reason }
        : { suspendedAt: null, suspendedReason: null },
    });

    return { name: organization.name, wasSuspended: organization.suspendedAt !== null };
  }

  findById(organizationId: string): Promise<Organization | null> {
    return this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { id: true, name: true, slug: true },
    });
  }

  async findVatSettings(organizationId: string): Promise<VatSettings> {
    const { vatNumber, vatRateBp } = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { vatNumber: true, vatRateBp: true },
    });

    return vatSettingsSchema.parse({ vatNumber, vatRateBp });
  }

  /** Locks the row, so parallel saves can't each record the same "before". */
  async lockVatSettings(
    transaction: Prisma.TransactionClient,
    organizationId: string,
  ): Promise<VatSettingsBefore> {
    await transaction.$executeRaw`
      SELECT 1 FROM organization WHERE id = ${organizationId}::uuid FOR UPDATE`;

    const { name, vatNumber, vatRateBp } = await transaction.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { name: true, vatNumber: true, vatRateBp: true },
    });

    return { name, settings: vatSettingsSchema.parse({ vatNumber, vatRateBp }) };
  }

  async setVatSettings(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    settings: VatSettings,
  ): Promise<void> {
    await transaction.organization.update({ where: { id: organizationId }, data: settings });
  }

  /** Locks the row, so two renames at once can't each record the same "before". */
  async lockName(transaction: Prisma.TransactionClient, organizationId: string): Promise<string> {
    await transaction.$executeRaw`
      SELECT 1 FROM organization WHERE id = ${organizationId}::uuid FOR UPDATE`;

    const { name } = await transaction.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { name: true },
    });

    return name;
  }

  /** The slug is untouched: it is an address, and an address that moves breaks links to it. */
  async rename(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    name: string,
  ): Promise<Organization> {
    return transaction.organization.update({
      where: { id: organizationId },
      data: { name },
      select: { id: true, name: true, slug: true },
    });
  }

  async findMember(organizationId: string, id: string): Promise<MemberRecord | null> {
    const member = await this.prisma.member.findFirst({ where: { id, organizationId } });

    return (
      member && {
        id: member.id,
        userId: member.userId,
        role: organizationRoleSchema.parse(member.role),
        joinedAt: member.createdAt,
      }
    );
  }

  /**
   * The old role is in the same statement as the write, so a role that moved on first means this
   * change didn't happen. False then, and nothing is recorded about it.
   */
  async setMemberRole(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    { id, role: from }: MemberRecord,
    role: OrganizationRole,
  ): Promise<boolean> {
    const { count } = await transaction.member.updateMany({
      where: { id, organizationId, role: from },
      data: { role },
    });

    return count > 0;
  }

  /**
   * Their door assignments go with them, so rejoining later starts with none. Returns the user
   * whose membership went, which the notice needs, or null when the row had already gone.
   */
  async removeMember(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    { id }: MemberRecord,
  ): Promise<string | null> {
    const member = await transaction.member.findFirst({ where: { id, organizationId } });
    const { count } = await transaction.member.deleteMany({ where: { id, organizationId } });

    if (member) {
      await transaction.eventStaff.deleteMany({
        where: { organizationId, userId: member.userId },
      });
    }

    return count > 0 && member ? member.userId : null;
  }

  async listMembers(organizationId: string): Promise<MemberRecord[]> {
    const members = await this.prisma.member.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'asc' },
    });

    return members.map(({ id, userId, role, createdAt }) => ({
      id,
      userId,
      role: organizationRoleSchema.parse(role),
      joinedAt: createdAt,
    }));
  }
}
