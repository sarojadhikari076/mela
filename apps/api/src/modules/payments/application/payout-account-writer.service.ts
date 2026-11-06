import { Injectable } from '@nestjs/common';
import type { PayoutStatus } from '@ticketpulse/contracts';
import type { Prisma } from '@ticketpulse/db';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';

import { writeTeamNotice } from '../../organizations/index.js';
import {
  payoutStatus,
  type StoredAccountState,
  type StripeAccountState,
} from '../domain/payout-status.js';
import {
  PaymentAccountsRepository,
  type PaymentAccountRecord,
} from '../infrastructure/payment-accounts.repository.js';

type Decide = (current: PaymentAccountRecord) => Partial<StoredAccountState> | null;

/**
 * Every change to a connected account, with its audit entry and the notice to the team in the
 * same transaction, which doc 09 requires: an organisation that can no longer be paid has to be
 * able to find out why. The repository is asked only for data.
 */
@Injectable()
export class PayoutAccountWriter {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounts: PaymentAccountsRepository,
    private readonly audit: AuditLog,
  ) {}

  /** Parallel clicks get the same account from Stripe, and only the first is recorded. */
  async connect(
    organizationId: string,
    organizationName: string,
    stripeAccountId: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      if ((await this.accounts.insert(transaction, organizationId, stripeAccountId)) > 0) {
        await this.recordConnected(transaction, organizationId, organizationName);
      }
    });
  }

  /** A disconnected organisation's new account, in place of the old one. */
  async reconnect(
    organizationId: string,
    organizationName: string,
    stripeAccountId: string,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      const taken = await this.accounts.takeOverDisconnected(
        transaction,
        organizationId,
        stripeAccountId,
      );

      if (taken > 0) {
        await this.recordConnected(transaction, organizationId, organizationName);
      }

      return taken > 0;
    });
  }

  /** A disconnected account keeps its last state, because a late event mustn't revive it. */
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

  private change(stripeAccountId: string, organizationName: string, next: Decide): Promise<void> {
    return this.prisma.$transaction(async (transaction) => {
      const current = await this.accounts.lockByStripeAccount(transaction, stripeAccountId);
      const data = next(current);

      if (!data) {
        return;
      }

      await this.accounts.applyState(transaction, stripeAccountId, data);

      const before = payoutStatus(current);
      const after = payoutStatus({ ...current, ...data });

      if (before !== after) {
        await this.recordChange(transaction, {
          organizationId: current.organizationId,
          organizationName,
          before,
          after,
        });
      }
    });
  }

  private async recordConnected(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    organizationName: string,
  ): Promise<void> {
    await this.audit.record(transaction, {
      organizationId,
      action: 'PAYOUTS_CONNECTED',
      targetId: organizationId,
      targetLabel: organizationName,
    });
  }

  private async recordChange(
    transaction: Prisma.TransactionClient,
    { organizationId, organizationName, before, after }: ChangeArgs,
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
}

type ChangeArgs = {
  organizationId: string;
  organizationName: string;
  before: PayoutStatus;
  after: PayoutStatus;
};
