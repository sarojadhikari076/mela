import { toCurrencyCode, type CurrencyCode } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import type { StoredAccountState, StripeAccountState } from '../domain/payout-status.js';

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

/** Data access only. `PayoutAccountWriter` owns the transactions and the audit entries. */
@Injectable()
export class PaymentAccountsRepository {
  constructor(private readonly prisma: PrismaService) {}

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

  /** Parallel clicks get the same account from Stripe, and only the first lands. */
  async insert(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    stripeAccountId: string,
  ): Promise<number> {
    const { count } = await transaction.paymentAccount.createMany({
      data: { organizationId, stripeAccountId },
      skipDuplicates: true,
    });

    return count;
  }

  /**
   * Swaps a disconnected account for a new one. `disconnectedAt` is in the same statement, so
   * only the first of parallel clicks matches, and the old account's id stays on its orders, so
   * their refunds still go there.
   */
  async takeOverDisconnected(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    stripeAccountId: string,
  ): Promise<number> {
    const { count } = await transaction.paymentAccount.updateMany({
      where: { organizationId, disconnectedAt: { not: null } },
      data: { ...UNVERIFIED, stripeAccountId, walletDomain: null, disconnectedAt: null },
    });

    return count;
  }

  /** Locks the row, so parallel updates can't each record the same change. */
  async lockByStripeAccount(
    transaction: Prisma.TransactionClient,
    stripeAccountId: string,
  ): Promise<PaymentAccountRecord> {
    await transaction.$executeRaw`
      SELECT 1 FROM payment_account WHERE stripe_account_id = ${stripeAccountId} FOR UPDATE`;

    return transaction.paymentAccount.findUniqueOrThrow({ where: { stripeAccountId } });
  }

  async applyState(
    transaction: Prisma.TransactionClient,
    stripeAccountId: string,
    data: Partial<StoredAccountState>,
  ): Promise<void> {
    await transaction.paymentAccount.update({ where: { stripeAccountId }, data });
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

  /** What the organisation sells in, which decides where its Stripe account opens (decision 433). */
  async organizationCurrency(organizationId: string): Promise<CurrencyCode> {
    const { currency } = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { currency: true },
    });

    return toCurrencyCode(currency);
  }
}
