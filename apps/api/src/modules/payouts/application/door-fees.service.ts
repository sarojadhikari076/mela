import type { DoorFeesOwed, ListDoorFeesOwed, RecordDoorFeePayment, Page } from '@mela/contracts';
import { isUuid, minorToDecimal, toCurrencyCode } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { toPage } from '#core/http/pagination.js';
import { Clock } from '#core/time/clock.js';

import { BoxOfficeFeesRepository } from '../../orders/index.js';
import { PlatformAuditRepository } from '../../platform-admin/index.js';
import { NoDoorFeesOwedError } from '../domain/door-fee-errors.js';
import { PayoutsRepository } from '../infrastructure/payouts.repository.js';

import { LedgerService } from './ledger.service.js';

const TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 30_000 };

/**
 * Mela's fees on door sales that no payout has netted (decision 470): staff see who owes them,
 * and record a payment when an organiser pays Mela directly, which settles them all.
 */
@Injectable()
export class DoorFeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fees: BoxOfficeFeesRepository,
    private readonly payouts: PayoutsRepository,
    private readonly ledger: LedgerService,
    private readonly log: PlatformAuditRepository,
    private readonly audit: AuditLog,
    private readonly clock: Clock,
  ) {}

  async owed({ page, pageSize }: ListDoorFeesOwed): Promise<Page<DoorFeesOwed>> {
    const { rows, total } = await this.fees.doorFeesOwed({ page, pageSize });

    return toPage(
      rows.map((row) => {
        const currency = toCurrencyCode(row.currency.trim());

        return {
          organization: { id: row.organizationId, name: row.name },
          currency,
          sales: row.sales,
          amount: { amountMinor: Number(row.amountMinor), currency },
          oldestSaleAt: row.oldestSaleAt.toISOString(),
        };
      }),
      total,
      { page, pageSize },
    );
  }

  /**
   * Under the lock a payout takes, so a payout and a payment can't both settle one sale's fee:
   * every fee still owed is settled, the ledger credited with exactly what was, and the log told.
   */
  async recordPayment(organizationId: string, { currency, reference }: RecordDoorFeePayment) {
    if (!isUuid(organizationId)) {
      throw new NoDoorFeesOwedError();
    }

    return this.prisma.$transaction(async (transaction) => {
      await this.payouts.lockBalance(transaction, organizationId, currency);

      const receivedAt = this.clock.now();
      const { sales, amountMinor } = await this.fees.settleAllBoxOfficeFees(transaction, {
        organizationId,
        currency,
        settledAt: receivedAt,
      });

      if (sales === 0) {
        throw new NoDoorFeesOwedError();
      }

      const payment = await transaction.feePayment.create({
        data: {
          organizationId,
          currency,
          amountMinor,
          sales,
          reference,
          recordedByName: this.audit.actorName,
          receivedAt,
        },
        include: { organization: { select: { name: true } } },
      });

      await this.ledger.recordFeePayment(transaction, payment);
      await this.log.record(transaction, {
        action: 'DOOR_FEES_PAID',
        targetType: 'ORGANIZATION',
        targetId: organizationId,
        targetLabel: `${payment.organization.name} · ${currency} ${minorToDecimal(amountMinor)}`,
        reason: reference,
        details: { sales: String(sales), feePaymentId: payment.id },
      });

      return {
        id: payment.id,
        amount: { amountMinor: Number(amountMinor), currency },
        sales,
        reference,
        receivedAt: receivedAt.toISOString(),
      };
    }, TRANSACTION_OPTIONS);
  }
}
