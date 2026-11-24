import type { BankPayoutStatus } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { pageWindow } from '#core/http/pagination.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

type Window = { page: number; pageSize: number };

/** Where a payout goes, as the organiser's check holds it. */
export type PayoutAccountFields = {
  bankName: string;
  bankBranch: string;
  accountName: string;
  accountNumberSealed: string;
  accountNumberLast4: string;
};

const WITH_ORGANIZATION = {
  organization: { select: { id: true, name: true } },
} as const satisfies Prisma.PayoutInclude;

export type PayoutRecord = Prisma.PayoutGetPayload<{ include: typeof WITH_ORGANIZATION }>;

/** `payout`, owned by this module (decision 466). Every write takes the caller's transaction. */
@Injectable()
export class PayoutsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantPrisma: TenantPrismaService,
  ) {}

  /**
   * One organisation's money in one currency, held for the rest of the transaction. A payout asked
   * for under it reads the balance, then takes from it, and the next one waits to read what is left.
   */
  async lockBalance(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    currency: string,
  ): Promise<void> {
    await transaction.$executeRaw`
      SELECT pg_advisory_xact_lock(hashtextextended(${`payout:${organizationId}:${currency}`}, 0))
    `;
  }

  /** The payout a request key already made, if any. Call it with the balance locked. */
  byKey(transaction: Prisma.TransactionClient, organizationId: string, clientKey: string) {
    return transaction.payout.findUnique({
      where: { organizationId_clientKey: { organizationId, clientKey } },
      include: WITH_ORGANIZATION,
    });
  }

  create(transaction: Prisma.TransactionClient, data: Prisma.PayoutUncheckedCreateInput) {
    return transaction.payout.create({ data, include: WITH_ORGANIZATION });
  }

  find(id: string, client: Prisma.TransactionClient = this.prisma) {
    return client.payout.findUnique({ where: { id }, include: WITH_ORGANIZATION });
  }

  /** Only from `from`, so two people moving one payout can't both do it. */
  async move(
    transaction: Prisma.TransactionClient,
    id: string,
    from: BankPayoutStatus,
    data: Prisma.PayoutUncheckedUpdateManyInput,
  ): Promise<boolean> {
    const { count } = await transaction.payout.updateMany({
      where: { id, status: from },
      data: { ...data, version: { increment: 1 } },
    });

    return count > 0;
  }

  /**
   * The account a payout is paid to, from the organiser's approved check, when Mela approves it:
   * a change the owner made since asking has been checked by then, and nothing changes it after.
   */
  async takeAccount(
    transaction: Prisma.TransactionClient,
    id: string,
    account: PayoutAccountFields,
  ): Promise<void> {
    await transaction.payout.update({ where: { id }, data: account });
  }

  /** The organiser's own payouts, newest first, through the tenant client (decision 1066). */
  async listOwn({ page, pageSize }: Window) {
    const [rows, total] = await Promise.all([
      this.tenantPrisma.client.payout.findMany({
        orderBy: [{ requestedAt: 'desc' }, { id: 'desc' }],
        ...pageWindow({ page, pageSize }),
        include: WITH_ORGANIZATION,
      }),
      this.tenantPrisma.client.payout.count(),
    ]);

    return { rows, total };
  }

  /** Staff's queue in one state, the longest waiting first. */
  async listByStatus(status: BankPayoutStatus, { page, pageSize }: Window) {
    const where = { status };
    const [rows, total] = await Promise.all([
      this.prisma.payout.findMany({
        where,
        orderBy: [{ requestedAt: 'asc' }, { id: 'asc' }],
        ...pageWindow({ page, pageSize }),
        include: WITH_ORGANIZATION,
      }),
      this.prisma.payout.count({ where }),
    ]);

    return { rows, total };
  }

  approvedIn(transaction: Prisma.TransactionClient, ids: readonly string[]) {
    return transaction.payout.findMany({
      where: { id: { in: [...ids] }, status: 'APPROVED' },
      orderBy: { requestedAt: 'asc' },
      include: WITH_ORGANIZATION,
    });
  }
}
