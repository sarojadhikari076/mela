import type {
  BankPayoutStatus,
  ExportPayouts,
  ListPlatformPayoutsQuery,
  MarkPayoutFailed,
  MarkPayoutPaid,
  PlatformAction,
  PlatformPayout,
  PlatformPayoutList,
} from '@mela/contracts';
import { isUuid, minorToDecimal, toCurrencyCode } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { toCsv } from '#core/http/csv.js';
import { toPage } from '#core/http/pagination.js';
import { Clock } from '#core/time/clock.js';

import { BoxOfficeFeesRepository } from '../../orders/index.js';
import { writeTeamNotice } from '../../organizations/index.js';
import { PlatformAuditRepository } from '../../platform-admin/index.js';
import { canBePaid } from '../domain/organizer-check.js';
import {
  PayoutNotAllowedError,
  PayoutNotFoundError,
  PayoutNotMovableError,
} from '../domain/payout-errors.js';
import { move } from '../domain/payout.js';
import { OrganizerChecksRepository } from '../infrastructure/organizer-checks.repository.js';
import { PayoutsRepository, type PayoutRecord } from '../infrastructure/payouts.repository.js';

import { AccountSeal } from './account-seal.js';
import { LedgerService } from './ledger.service.js';
import { toPlatformPayoutView } from './payout-view.js';

const TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 30_000 };

type Step = {
  from: BankPayoutStatus;
  to: BankPayoutStatus;
  action: PlatformAction;
  data: (now: Date) => Prisma.PayoutUncheckedUpdateManyInput;
  reason?: string;
  /** Money that goes back to the organiser's balance, for a payout that won't be paid. */
  returnsMoney?: boolean;
  /** More to do in the same transaction, such as settling the door fees a paid payout netted. */
  then?: (transaction: Prisma.TransactionClient, payout: PayoutRecord, now: Date) => Promise<void>;
};

/**
 * Mela staff's side of payouts (decision 466): approving what an owner asked for, sending approved
 * ones in the bank's bulk transfer file, and saying whether each was paid. Every step is in the
 * platform log and emailed to the owner and finance, in the transaction that makes it.
 */
@Injectable()
export class PayoutsReview {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payouts: PayoutsRepository,
    private readonly checks: OrganizerChecksRepository,
    private readonly ledger: LedgerService,
    private readonly fees: BoxOfficeFeesRepository,
    private readonly seal: AccountSeal,
    private readonly log: PlatformAuditRepository,
    private readonly audit: AuditLog,
    private readonly clock: Clock,
  ) {}

  async list({ status, page, pageSize }: ListPlatformPayoutsQuery): Promise<PlatformPayoutList> {
    const { rows, total } = await this.payouts.listByStatus(status, { page, pageSize });

    return toPage(rows.map(toPlatformPayoutView), total, { page, pageSize });
  }

  /**
   * Only while the organiser's check is still approved: a changed bank account waits for staff.
   * The payout then takes the account on that check, so it goes where Mela last checked.
   */
  approve(id: string): Promise<PlatformPayout> {
    return this.step(id, {
      from: 'REQUESTED',
      to: 'APPROVED',
      action: 'PAYOUT_APPROVED',
      data: (now) => ({
        status: 'APPROVED',
        approvedAt: now,
        approvedByName: this.audit.actorName,
      }),
      then: async (transaction, payout) => {
        const check = await this.checks.find(payout.organizationId, transaction);

        if (!check?.accountNumberSealed || !canBePaid(check.status)) {
          throw new PayoutNotAllowedError();
        }

        await this.payouts.takeAccount(transaction, payout.id, {
          bankName: check.bankName,
          bankBranch: check.bankBranch,
          accountName: check.accountName,
          accountNumberSealed: check.accountNumberSealed,
          accountNumberLast4: check.accountNumberLast4,
        });
      },
    });
  }

  /** The bank took the transfer: Mela's door fees netted off by it are settled too. */
  markPaid(id: string, { reference }: MarkPayoutPaid): Promise<PlatformPayout> {
    return this.step(id, {
      from: 'SENT',
      to: 'PAID',
      action: 'PAYOUT_PAID',
      reason: reference,
      data: (now) => ({ status: 'PAID', paidAt: now, bankReference: reference }),
      then: async (transaction, payout, now) => {
        await this.fees.settleBoxOfficeFees(transaction, {
          organizationId: payout.organizationId,
          currency: payout.currency.trim(),
          through: payout.requestedAt,
          settledAt: now,
        });
      },
    });
  }

  markFailed(id: string, { reason }: MarkPayoutFailed): Promise<PlatformPayout> {
    return this.step(id, {
      from: 'SENT',
      to: 'FAILED',
      action: 'PAYOUT_FAILED',
      reason,
      returnsMoney: true,
      data: (now) => ({ status: 'FAILED', failedAt: now, failureReason: reason }),
    });
  }

  /** Before it is sent, a payout that shouldn't go is cancelled, and its money goes back. */
  async cancel(id: string, { reason }: MarkPayoutFailed): Promise<PlatformPayout> {
    const payout = await this.found(id);
    const from = payout.status === 'APPROVED' ? 'APPROVED' : 'REQUESTED';

    return this.step(id, {
      from,
      to: 'CANCELLED',
      action: 'PAYOUT_CANCELLED_BY_STAFF',
      reason,
      returnsMoney: true,
      data: (now) => ({ status: 'CANCELLED', cancelledAt: now, failureReason: reason }),
    });
  }

  /**
   * The bank's bulk transfer file for approved payouts, one line each, with the full account
   * number opened for it alone; the payouts it holds are marked sent, and the log says who made it.
   * All of those named or none: one cancelled meanwhile refuses the file, so it is always what
   * staff chose.
   */
  async exportBankFile({ payoutIds }: ExportPayouts): Promise<string> {
    return this.prisma.$transaction(async (transaction) => {
      const rows = await this.payouts.approvedIn(transaction, payoutIds);

      if (rows.length === 0 || rows.length !== new Set(payoutIds).size) {
        throw new PayoutNotMovableError('not approved', 'SENT');
      }

      const now = this.clock.now();
      const lines = rows.map((payout) => [
        payout.id.slice(0, 8).toUpperCase(),
        payout.organization.name,
        payout.accountName,
        payout.bankName,
        payout.bankBranch,
        this.seal.open(payout.accountNumberSealed, payout.organizationId),
        minorToDecimal(payout.amountMinor),
        payout.currency.trim(),
        `MELA ${payout.id.slice(0, 8).toUpperCase()}`,
      ]);

      for (const payout of rows) {
        if (
          !(await this.payouts.move(transaction, payout.id, 'APPROVED', {
            status: 'SENT',
            sentAt: now,
          }))
        ) {
          throw new PayoutNotMovableError(payout.status, 'SENT');
        }

        await this.notify(transaction, payout, 'SENT');
      }

      await this.log.record(transaction, {
        action: 'PAYOUTS_EXPORTED',
        targetType: 'SYSTEM',
        targetId: rows[0]?.id ?? '',
        targetLabel: `${String(rows.length)} payouts`,
        details: { payouts: rows.map(({ id }) => id).join(',') },
      });

      return toCsv([
        [
          'Payout',
          'Organiser',
          'Account holder',
          'Bank',
          'Branch',
          'Account number',
          'Amount',
          'Currency',
          'Narration',
        ],
        ...lines,
      ]);
    }, TRANSACTION_OPTIONS);
  }

  private async found(id: string): Promise<PayoutRecord> {
    const payout = isUuid(id) ? await this.payouts.find(id) : null;

    if (!payout) {
      throw new PayoutNotFoundError();
    }

    return payout;
  }

  /** One move of one payout, with its log entry, its email and any money going back, together. */
  private async step(id: string, { from, to, action, data, reason, returnsMoney, then }: Step) {
    await this.found(id);

    await this.prisma.$transaction(async (transaction) => {
      const payout = await this.payouts.find(id, transaction);

      if (!payout) {
        throw new PayoutNotFoundError();
      }

      move(payout.status, to);

      const now = this.clock.now();

      if (!(await this.payouts.move(transaction, id, from, data(now)))) {
        throw new PayoutNotMovableError(payout.status, to);
      }

      await then?.(transaction, payout, now);

      if (returnsMoney === true) {
        await this.ledger.recordPayoutReturned(transaction, payout, now);
      }

      await this.log.record(transaction, {
        action,
        targetType: 'ORGANIZATION',
        targetId: payout.organizationId,
        targetLabel: `${payout.organization.name} · ${payout.currency.trim()} ${minorToDecimal(payout.amountMinor)}`,
        reason: reason ?? null,
        details: { payoutId: id },
      });
      await this.notify(transaction, payout, to, reason);
    }, TRANSACTION_OPTIONS);

    return toPlatformPayoutView(await this.found(id));
  }

  private notify(
    transaction: Prisma.TransactionClient,
    payout: PayoutRecord,
    status: BankPayoutStatus,
    detail?: string,
  ): Promise<void> {
    return writeTeamNotice(transaction, {
      kind: 'PAYOUT_UPDATED',
      organizationId: payout.organizationId,
      status,
      amountMinor: Number(payout.amountMinor),
      currency: toCurrencyCode(payout.currency.trim()),
      detail: detail ?? '',
    });
  }
}
