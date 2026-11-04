import { Injectable } from '@nestjs/common';
import type { Prisma } from '@ticketpulse/db';
import {
  organizationRoleSchema,
  vatSettingsSchema,
  type CreateOrganizationInput,
  type Membership,
  type Organization,
  type OrganizationRole,
  type VatSettings,
} from '@ticketpulse/contracts';

import { AuditLog } from '../../../core/audit/audit-log.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { writeOutboxEvent } from '../../../core/outbox/outbox.js';
import { OrganizationSlugTakenError } from '../domain/organization-errors.js';
import { MEMBER_REMOVED_TOPIC, MEMBER_ROLE_CHANGED_TOPIC } from './team-notices.js';

const UNIQUE_VIOLATION = 'P2002';

export type MemberRecord = { id: string; userId: string; role: OrganizationRole; joinedAt: Date };

function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === UNIQUE_VIOLATION;
}

const ORGANIZATION_WITH_SUSPENSION = {
  id: true,
  name: true,
  slug: true,
  suspendedAt: true,
  suspendedReason: true,
} as const;

function toMembership(
  organization: {
    id: string;
    name: string;
    slug: string;
    suspendedAt: Date | null;
    suspendedReason: string | null;
  },
  role: string,
): Membership {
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

function auditedVat({ vatNumber, vatRateBp }: { vatNumber: string | null; vatRateBp: number }) {
  return { vatNumber: vatNumber ?? 'Not registered', vatRateBp: String(vatRateBp) };
}

@Injectable()
export class OrganizationsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLog,
  ) {}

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
  setVatSettings(organizationId: string, settings: VatSettings): Promise<void> {
    return this.prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw`
        SELECT 1 FROM organization WHERE id = ${organizationId}::uuid FOR UPDATE`;

      const { name, vatNumber, vatRateBp } = await transaction.organization.findUniqueOrThrow({
        where: { id: organizationId },
        select: { name: true, vatNumber: true, vatRateBp: true },
      });

      if (vatNumber === settings.vatNumber && vatRateBp === settings.vatRateBp) {
        return;
      }

      await transaction.organization.update({ where: { id: organizationId }, data: settings });
      await this.audit.record(transaction, {
        organizationId,
        action: 'VAT_SETTINGS_CHANGED',
        targetId: organizationId,
        targetLabel: name,
        before: auditedVat({ vatNumber, vatRateBp }),
        after: auditedVat(settings),
      });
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

  /** Nothing is recorded if the role moved on first, because this change then didn't happen. */
  setMemberRole(
    organizationId: string,
    { id, userId, role: from }: MemberRecord,
    role: OrganizationRole,
    targetLabel: string,
  ): Promise<void> {
    return this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.member.updateMany({
        where: { id, organizationId, role: from },
        data: { role },
      });

      if (count > 0) {
        await this.audit.record(transaction, {
          organizationId,
          action: 'MEMBER_ROLE_CHANGED',
          targetId: id,
          targetLabel,
          before: { role: from },
          after: { role },
        });
        await writeOutboxEvent(transaction, MEMBER_ROLE_CHANGED_TOPIC, {
          organizationId,
          userId,
          before: from,
          after: role,
          actorName: this.audit.actorName,
        });
      }
    });
  }

  removeMember(
    organizationId: string,
    { id, role }: MemberRecord,
    targetLabel: string,
  ): Promise<void> {
    return this.prisma.$transaction(async (transaction) => {
      const member = await transaction.member.findFirst({ where: { id, organizationId } });
      const { count } = await transaction.member.deleteMany({ where: { id, organizationId } });

      // Their door assignments go with them, so rejoining later starts with none.
      if (member) {
        await transaction.eventStaff.deleteMany({
          where: { organizationId, userId: member.userId },
        });
      }

      if (count > 0) {
        await this.audit.record(transaction, {
          organizationId,
          action: 'MEMBER_REMOVED',
          targetId: id,
          targetLabel,
          before: { role },
        });
      }

      if (count > 0 && member) {
        await writeOutboxEvent(transaction, MEMBER_REMOVED_TOPIC, {
          organizationId,
          userId: member.userId,
          actorName: this.audit.actorName,
        });
      }
    });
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
