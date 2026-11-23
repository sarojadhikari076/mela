import { organizationRoleSchema, type OrganizationRole } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

export type MemberRecord = { id: string; userId: string; role: OrganizationRole; joinedAt: Date };

/** An organisation's members: who is in it, in which role, and leaving it. */
@Injectable()
export class MembersRepository {
  constructor(private readonly prisma: PrismaService) {}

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

  /** Who is on one event: the people a role scoped to events works it as (doc 03). */
  async onEvent(organizationId: string, eventId: string): Promise<Set<string>> {
    const rows = await this.prisma.eventStaff.findMany({
      where: { organizationId, eventId },
      select: { userId: true },
    });

    return new Set(rows.map(({ userId }) => userId));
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
