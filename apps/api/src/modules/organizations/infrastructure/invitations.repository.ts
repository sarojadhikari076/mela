import { Injectable } from '@nestjs/common';
import { invitableRoleSchema, type InvitableRole } from '@ticketpulse/contracts';
import type { Prisma } from '@ticketpulse/db';

import { isUniqueViolation } from '../../../core/database/prisma-errors.js';
import { AuditLog } from '../../../core/audit/audit-log.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { writeOutboxEvent } from '../../../core/outbox/outbox.js';
import { InvitationAlreadyPendingError } from '../domain/organization-errors.js';

const PENDING = 'pending';

export const INVITATION_SENT_TOPIC = 'invitation.sent';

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

type NewInvitation = {
  organizationId: string;
  inviterId: string;
  email: string;
  role: InvitableRole;
  tokenNonce: string;
  expiresAt: Date;
};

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

@Injectable()
export class InvitationsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLog,
  ) {}

  async create(invitation: NewInvitation): Promise<InvitationRecord> {
    try {
      return await this.prisma.$transaction(async (transaction) => {
        const row = await transaction.invitation.create({
          data: invitation,
          include: WITH_ORGANIZATION,
        });

        await writeOutboxEvent(transaction, INVITATION_SENT_TOPIC, { invitationId: row.id });
        await this.audit.record(transaction, {
          organizationId: row.organizationId,
          action: 'INVITATION_SENT',
          targetId: row.id,
          targetLabel: row.email,
          after: { role: invitation.role },
        });

        return toRecord(row);
      });
    } catch (error) {
      // A database rule allows one pending invitation per address, even for two parallel requests.
      if (isUniqueViolation(error)) {
        throw new InvitationAlreadyPendingError();
      }

      throw error;
    }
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
    organizationId: string,
    id: string,
    tokenNonce: string,
    expiresAt: Date,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.invitation.updateMany({
        where: { id, organizationId, status: PENDING },
        data: { tokenNonce, expiresAt, emailSentAt: null },
      });

      if (count === 0) {
        return false;
      }

      await writeOutboxEvent(transaction, INVITATION_SENT_TOPIC, { invitationId: id });
      await this.audit.record(transaction, {
        organizationId,
        action: 'INVITATION_RESENT',
        targetId: id,
        targetLabel: await this.emailOf(transaction, id),
      });

      return true;
    });
  }

  private async emailOf(transaction: Prisma.TransactionClient, id: string): Promise<string> {
    const { email } = await transaction.invitation.findUniqueOrThrow({ where: { id } });

    return email;
  }

  revoke(organizationId: string, id: string): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.invitation.updateMany({
        where: { id, organizationId, status: PENDING },
        data: { status: 'revoked' },
      });

      if (count === 0) {
        return false;
      }

      await this.audit.record(transaction, {
        organizationId,
        action: 'INVITATION_WITHDRAWN',
        targetId: id,
        targetLabel: await this.emailOf(transaction, id),
      });

      return true;
    });
  }

  async markEmailed(id: string, tokenNonce: string, sentAt: Date): Promise<void> {
    await this.prisma.invitation.updateMany({
      where: { id, tokenNonce },
      data: { emailSentAt: sentAt },
    });
  }

  /** The status check and the write are one statement, so a link can only be spent once. */
  async accept(record: InvitationRecord, userId: string) {
    const { id, organizationId, role, tokenNonce, email } = record;

    return this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.invitation.updateMany({
        where: { id, organizationId, tokenNonce, status: PENDING },
        data: { status: 'accepted' },
      });

      if (count === 0) {
        return false;
      }

      await transaction.member.create({ data: { organizationId, userId, role } });
      await this.audit.record(transaction, {
        organizationId,
        action: 'INVITATION_ACCEPTED',
        targetId: id,
        targetLabel: email,
        after: { role },
      });

      return true;
    });
  }
}
