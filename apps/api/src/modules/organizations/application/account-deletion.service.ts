import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { AccountControls } from '../../identity/index.js';
import {
  AccountDeletionBlockedError,
  ConfirmationMismatchError,
} from '../domain/organization-errors.js';
import { AccountDeletionReadModel } from '../infrastructure/account-deletion.read-model.js';

type DeleteAccountArgs = { userId: string; name: string; email: string; confirmEmail: string };

/**
 * A person deleting their own account (decision 767). Here, above `identity`, because what stops
 * it is the organisations they answer for, and leaving each team is this module's to record.
 */
@Injectable()
export class AccountDeletionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly readModel: AccountDeletionReadModel,
    private readonly accounts: AccountControls,
    private readonly audit: AuditLog,
    private readonly clock: Clock,
  ) {}

  async deleteAccount({ userId, name, email, confirmEmail }: DeleteAccountArgs): Promise<void> {
    if (confirmEmail.toLowerCase() !== email.toLowerCase()) {
      throw new ConfirmationMismatchError();
    }

    const blockers = await this.readModel.blockers(userId, this.clock.now());

    if (blockers.length > 0) {
      throw new AccountDeletionBlockedError(undefined, { organizations: blockers });
    }

    await this.prisma.$transaction(async (transaction) => {
      const memberships = await transaction.member.findMany({
        where: { userId },
        select: { id: true, organizationId: true, role: true },
      });

      for (const { id, organizationId, role } of memberships) {
        await this.audit.record(transaction, {
          organizationId,
          action: 'ACCOUNT_DELETED',
          targetId: id,
          targetLabel: name,
          before: { role },
        });
      }

      await transaction.eventStaff.deleteMany({ where: { userId } });
      await transaction.member.deleteMany({ where: { userId } });
      await this.accounts.erase(transaction, userId);
    });
  }
}
