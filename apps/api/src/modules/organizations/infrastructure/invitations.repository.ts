import { invitableRoleSchema, type InvitableRole } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

const PENDING = 'pending';

export type InvitationRecord = {
  id: string;
  organizationId: string;
  organizationName: string;
  inviterId: string;
  email: string;
  role: InvitableRole;
  status: string;
  tokenNonce: string;
  emailSentAt: Date | null;
  expiresAt: Date;
};

export type NewInvitation = {
  organizationId: string;
  inviterId: string;
  email: string;
  role: InvitableRole;
  tokenNonce: string;
  expiresAt: Date;
};

type RenewArgs = { organizationId: string; id: string; tokenNonce: string; expiresAt: Date };

const WITH_ORGANIZATION = { organization: { select: { name: true } } } as const;

function toRecord({
  organization,
  role,
  ...row
}: Omit<InvitationRecord, 'organizationName' | 'role'> & {
  role: string | null;
  organization: { name: string };
}): InvitationRecord {
  return {
    id: row.id,
    organizationId: row.organizationId,
    organizationName: organization.name,
    inviterId: row.inviterId,
    email: row.email,
    role: invitableRoleSchema.parse(role),
    status: row.status,
    tokenNonce: row.tokenNonce,
    emailSentAt: row.emailSentAt,
    expiresAt: row.expiresAt,
  };
}

/**
 * Data access only. Every write takes its caller's transaction, because the audit entry and the
 * email the invitation queues have to be saved or lost with the row itself (doc 09).
 */
@Injectable()
export class InvitationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * A database rule allows one pending invitation per address, so two parallel requests raise a
   * unique violation here rather than both landing.
   */
  async insert(
    transaction: Prisma.TransactionClient,
    invitation: NewInvitation,
  ): Promise<InvitationRecord> {
    return toRecord(
      await transaction.invitation.create({ data: invitation, include: WITH_ORGANIZATION }),
    );
  }

  /**
   * Members and invitations still open, which is what the team limit counts: an invitation holds
   * a place until it is accepted, revoked or runs out (decision 496).
   */
  async countTeam(
    client: Pick<Prisma.TransactionClient, 'member' | 'invitation'>,
    organizationId: string,
    now: Date,
  ): Promise<number> {
    const [members, invited] = await Promise.all([
      client.member.count({ where: { organizationId } }),
      client.invitation.count({
        where: { organizationId, status: PENDING, expiresAt: { gt: now } },
      }),
    ]);

    return members + invited;
  }

  async listPending(organizationId: string): Promise<InvitationRecord[]> {
    const rows = await this.prisma.invitation.findMany({
      where: { organizationId, status: PENDING },
      orderBy: { createdAt: 'desc' },
      include: WITH_ORGANIZATION,
    });

    return rows.map(toRecord);
  }

  async find(id: string): Promise<InvitationRecord | null> {
    const row = await this.prisma.invitation.findUnique({
      where: { id },
      include: WITH_ORGANIZATION,
    });

    return row && toRecord(row);
  }

  /** A new nonce kills the earlier link, and clearing the send time lets the email go again. */
  async renew(
    transaction: Prisma.TransactionClient,
    { organizationId, id, tokenNonce, expiresAt }: RenewArgs,
  ): Promise<boolean> {
    const { count } = await transaction.invitation.updateMany({
      where: { id, organizationId, status: PENDING },
      data: { tokenNonce, expiresAt, emailSentAt: null },
    });

    return count > 0;
  }

  /** The label on an audit entry, read inside the write's own transaction. */
  async emailOf(transaction: Prisma.TransactionClient, id: string): Promise<string> {
    const { email } = await transaction.invitation.findUniqueOrThrow({ where: { id } });

    return email;
  }

  async revoke(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    id: string,
  ): Promise<boolean> {
    const { count } = await transaction.invitation.updateMany({
      where: { id, organizationId, status: PENDING },
      data: { status: 'revoked' },
    });

    return count > 0;
  }

  async markEmailed(id: string, tokenNonce: string, sentAt: Date): Promise<void> {
    await this.prisma.invitation.updateMany({
      where: { id, tokenNonce },
      data: { emailSentAt: sentAt },
    });
  }

  /** The status check and the write are one statement, so a link can only be spent once. */
  async accept(
    transaction: Prisma.TransactionClient,
    record: InvitationRecord,
    userId: string,
  ): Promise<boolean> {
    const { id, organizationId, role, tokenNonce } = record;
    const { count } = await transaction.invitation.updateMany({
      where: { id, organizationId, tokenNonce, status: PENDING },
      data: { status: 'accepted' },
    });

    if (count === 0) {
      return false;
    }

    await transaction.member.create({ data: { organizationId, userId, role } });

    return true;
  }
}
