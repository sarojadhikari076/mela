import { Injectable } from '@nestjs/common';

import { AuditLog } from '../../../core/audit/audit-log.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { writeTeamNotice } from '../../organizations/index.js';
import type { PayoutStatus } from '@ticketpulse/contracts';

import type { Prisma } from '@ticketpulse/db';
import {
  payoutStatus,
  type StoredAccountState,
  type StripeAccountState,
} from '../domain/payout-status.js';

export type PaymentAccountRecord = StripeAccountState & {
  organizationId: string;
  stripeAccountId: string;
  walletDomain: string | null;
  disconnectedAt: Date | null;
};

/** What a brand-new account starts as, before Stripe has said anything. */
const UNVERIFIED: StripeAccountState = {
  chargesEnabled: false,
  payoutsEnabled: false,
  detailsDue: true,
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
    const rows = await this.prisma.paymentAccount.findMany({
      where: { disconnectedAt: null },
      select: { stripeAccountId: true },
    });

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

  /**
   * Locks the row, so parallel updates can't each record the same change. A disconnected account
   * keeps its last state, because a late event mustn't revive it.
   */
  applyState(
    stripeAccountId: string,
    organizationName: string,
    state: StripeAccountState,
  ): Promise<void> {
    return this.change(stripeAccountId, organizationName, (current) =>
      current.disconnectedAt ? null : state,
    );
  }

  /** Repeating it changes nothing, so a replayed event records nothing twice. */
  disconnect(stripeAccountId: string, organizationName: string, at: Date): Promise<void> {
    return this.change(stripeAccountId, organizationName, (current) =>
      current.disconnectedAt
        ? null
        : { chargesEnabled: false, payoutsEnabled: false, detailsDue: false, disconnectedAt: at },
    );
  }

  /**
   * Swaps a disconnected account for a new one. Only the first of parallel clicks matches, and the
   * old account's id stays on its orders, so their refunds still go there.
   */
  async reconnect(
    organizationId: string,
    organizationName: string,
    stripeAccountId: string,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.paymentAccount.updateMany({
        where: { organizationId, disconnectedAt: { not: null } },
        data: { ...UNVERIFIED, stripeAccountId, walletDomain: null, disconnectedAt: null },
      });

      if (count > 0) {
        await this.audit.record(transaction, {
          organizationId,
          action: 'PAYOUTS_CONNECTED',
          targetId: organizationId,
          targetLabel: organizationName,
        });
      }

      return count > 0;
    });
  }

  private change(
    stripeAccountId: string,
    organizationName: string,
    next: (current: PaymentAccountRecord) => Partial<StoredAccountState> | null,
  ): Promise<void> {
    return this.prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw`
        SELECT 1 FROM payment_account WHERE stripe_account_id = ${stripeAccountId} FOR UPDATE`;

      const current = await transaction.paymentAccount.findUniqueOrThrow({
        where: { stripeAccountId },
      });
      const data = next(current);

      if (!data) {
        return;
      }

      await transaction.paymentAccount.update({ where: { stripeAccountId }, data });

      const before = payoutStatus(current);
      const after = payoutStatus({ ...current, ...data });

      if (before !== after) {
        await this.recordChange(
          transaction,
          current.organizationId,
          organizationName,
          before,
          after,
        );
      }
    });
  }

  private async recordChange(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    organizationName: string,
    before: PayoutStatus,
    after: PayoutStatus,
  ): Promise<void> {
    await this.audit.record(transaction, {
      organizationId,
      action: 'PAYOUTS_STATUS_CHANGED',
      targetId: organizationId,
      targetLabel: organizationName,
      before: { status: before },
      after: { status: after },
    });
    await writeTeamNotice(transaction, { kind: 'PAYOUTS_CHANGED', organizationId, before, after });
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
