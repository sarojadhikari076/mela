import { isUuid, organizationRoleSchema, type MyOrganization } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';

import { LastOwnerError, MemberNotFoundError } from '../domain/organization-errors.js';

type LeaveArgs = { userId: string; name: string; organizationId: string };

/**
 * The organisations a person belongs to, from their own side (decision 848): which they can
 * leave, and leaving one. Every query is by the caller's own user id, so nobody reaches another
 * person's place on a team through here.
 */
@Injectable()
export class MyOrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLog,
  ) {}

  async list(userId: string): Promise<MyOrganization[]> {
    const memberships = await this.prisma.member.findMany({
      where: { userId },
      select: { role: true, organization: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'asc' },
    });
    const owned = memberships
      .filter(({ role }) => role === 'owner')
      .map(({ organization }) => organization.id);
    const owners = await this.prisma.member.groupBy({
      by: ['organizationId'],
      where: { organizationId: { in: owned }, role: 'owner' },
      _count: true,
    });
    const ownerCount = new Map(
      owners.map(({ organizationId, _count }) => [organizationId, _count]),
    );

    return memberships.map(({ role, organization: { id, name } }) => ({
      id,
      name,
      role: organizationRoleSchema.parse(role),
      isOnlyOwner: role === 'owner' && (ownerCount.get(id) ?? 0) <= 1,
    }));
  }

  /**
   * Takes the person off the team, with their event assignments, and records it in that
   * organisation's activity. The organisation's row is locked first, so two owners leaving at
   * once can't both count the other as staying.
   */
  async leave({ userId, name, organizationId }: LeaveArgs): Promise<void> {
    if (!isUuid(organizationId)) {
      throw new MemberNotFoundError();
    }

    await this.prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw`
        SELECT 1 FROM organization WHERE id = ${organizationId}::uuid FOR UPDATE`;

      const member = await transaction.member.findFirst({ where: { organizationId, userId } });

      if (!member) {
        throw new MemberNotFoundError();
      }

      if (
        member.role === 'owner' &&
        (await transaction.member.count({ where: { organizationId, role: 'owner' } })) <= 1
      ) {
        throw new LastOwnerError();
      }

      await transaction.eventStaff.deleteMany({ where: { organizationId, userId } });
      await transaction.member.delete({ where: { id: member.id } });
      await this.audit.record(transaction, {
        organizationId,
        action: 'MEMBER_LEFT',
        targetId: member.id,
        targetLabel: name,
        before: { role: member.role },
      });
    });
  }
}
