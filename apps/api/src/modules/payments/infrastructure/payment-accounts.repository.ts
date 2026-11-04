import { Injectable } from '@nestjs/common';

import { AuditLog } from '../../../core/audit/audit-log.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { writeTeamNotice } from '../../organizations/index.js';
import { payoutStatus, type StripeAccountState } from '../domain/payout-status.js';

export type PaymentAccountRecord = StripeAccountState & {
  organizationId: string;
  stripeAccountId: string;
  walletDomain: string | null;
};

@Injectable()
export class PaymentAccountsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLog,
  ) {}

  findByOrganization(organizationId: string): Promise<PaymentAccountRecord | null> {
    return this.prisma.paymentAccount.findUnique({ where: { organizationId } });
  }

  findByStripeAccount(stripeAccountId: string): Promise<PaymentAccountRecord | null> {
    return this.prisma.paymentAccount.findUnique({ where: { stripeAccountId } });
  }

  async allStripeAccountIds(): Promise<string[]> {
    const rows = await this.prisma.paymentAccount.findMany({ select: { stripeAccountId: true } });

    return rows.map(({ stripeAccountId }) => stripeAccountId);
  }

  /** Parallel clicks get the same account from Stripe, and only the first is recorded. */
  async create(
    organizationId: string,
    organizationName: string,
    stripeAccountId: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.paymentAccount.createMany({
        data: { organizationId, stripeAccountId },
        skipDuplicates: true,
      });

      if (count > 0) {
        await this.audit.record(transaction, {
          organizationId,
          action: 'PAYOUTS_CONNECTED',
          targetId: organizationId,
          targetLabel: organizationName,
        });
      }
    });
  }

  /** Locks the row, so parallel updates can't each record the same change. */
  applyState(
    stripeAccountId: string,
    organizationName: string,
    state: StripeAccountState,
  ): Promise<void> {
    return this.prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw`
        SELECT 1 FROM payment_account WHERE stripe_account_id = ${stripeAccountId} FOR UPDATE`;

      const current = await transaction.paymentAccount.findUniqueOrThrow({
        where: { stripeAccountId },
      });
      const before = payoutStatus(current);
      const after = payoutStatus(state);

      await transaction.paymentAccount.update({ where: { stripeAccountId }, data: state });

      if (before !== after) {
        await this.audit.record(transaction, {
          organizationId: current.organizationId,
          action: 'PAYOUTS_STATUS_CHANGED',
          targetId: current.organizationId,
          targetLabel: organizationName,
          before: { status: before },
          after: { status: after },
        });
        await writeTeamNotice(transaction, {
          kind: 'PAYOUTS_CHANGED',
          organizationId: current.organizationId,
          before,
          after,
        });
      }
    });
  }

  async saveWalletDomain(stripeAccountId: string, walletDomain: string): Promise<void> {
    await this.prisma.paymentAccount.update({ where: { stripeAccountId }, data: { walletDomain } });
  }

  async organizationName(organizationId: string): Promise<string> {
    const { name } = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { name: true },
    });

    return name;
  }
}
