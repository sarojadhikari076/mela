import type { BankPayout, BankPayoutList, ListPayoutsQuery, RequestPayout } from '@mela/contracts';
import { isUuid, minorToDecimal } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { RequestKeyReusedError } from '#core/errors/request-key-reused-error.js';
import { toPage } from '#core/http/pagination.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { canBePaid } from '../domain/organizer-check.js';
import {
  PayoutNotAllowedError,
  PayoutNotFoundError,
  PayoutNotMovableError,
} from '../domain/payout-errors.js';
import { checkAsk } from '../domain/payout.js';
import { OrganizerChecksRepository } from '../infrastructure/organizer-checks.repository.js';
import { PayoutsRepository } from '../infrastructure/payouts.repository.js';

import { LedgerService } from './ledger.service.js';
import { PayoutPolicySource } from './payout-policy.js';
import { toPayoutView } from './payout-view.js';

const TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 15_000 };

/**
 * The owner's side of payouts (decision 466): asking for what is available, and taking a request
 * back before Mela has sent it. Everything that moves money happens under one organisation's
 * balance lock, in the transaction that writes the ledger.
 */
@Injectable()
export class PayoutsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payouts: PayoutsRepository,
    private readonly checks: OrganizerChecksRepository,
    private readonly ledger: LedgerService,
    private readonly policies: PayoutPolicySource,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  async list(query: ListPayoutsQuery): Promise<BankPayoutList> {
    const { rows, total } = await this.payouts.listForOrganization(
      this.tenant.organizationId,
      query,
    );

    return toPage(rows.map(toPayoutView), total, query);
  }

  /**
   * The amount, or everything available. Paid only to the account on the approved check, copied
   * now, so changing the check later can't redirect a payout Mela has already agreed to. The
   * request's key is looked up first, under the balance lock (decision 1057): the same request
   * again gives back the payout it made, whatever has become of it since, and the same key with
   * another currency or amount is refused. An amount left out means "everything available", which
   * the stored payout can't be told from afterwards, so it matches the payout the key made.
   */
  async request({ clientKey, currency, amountMinor }: RequestPayout): Promise<BankPayout> {
    const { organizationId } = this.tenant;
    const policy = await this.policies.policyFor(organizationId);

    const payout = await this.prisma
      .$transaction(async (transaction) => {
        await this.payouts.lockBalance(transaction, organizationId, currency);

        const earlier = await this.payouts.byKey(transaction, organizationId, clientKey);

        if (earlier) {
          if (
            earlier.currency.trim() !== currency ||
            (amountMinor !== undefined && earlier.amountMinor !== BigInt(amountMinor))
          ) {
            throw new RequestKeyReusedError();
          }

          return earlier;
        }

        const check = await this.checks.find(organizationId, transaction);
        const balance = await this.ledger.balanceIn(organizationId, currency, transaction);
        const availableMinor = balance?.availableMinor ?? 0n;
        const amount = amountMinor === undefined ? availableMinor : BigInt(amountMinor);

        checkAsk({
          amountMinor: amount,
          availableMinor,
          advanceLimitMinor: policy.advanceLimitMinor(currency),
          canBePaid: canBePaid(check?.status ?? null),
        });

        if (!check?.accountNumberSealed) {
          throw new PayoutNotAllowedError();
        }

        const created = await this.payouts.create(transaction, {
          organizationId,
          currency,
          amountMinor: amount,
          bankName: check.bankName,
          bankBranch: check.bankBranch,
          accountName: check.accountName,
          accountNumberSealed: check.accountNumberSealed,
          accountNumberLast4: check.accountNumberLast4,
          clientKey,
          requestedByName: this.audit.actorName,
          requestedAt: this.clock.now(),
        });

        await this.ledger.recordPayout(transaction, created, created.requestedAt);
        await this.audit.record(transaction, {
          organizationId,
          action: 'PAYOUT_REQUESTED',
          targetId: created.id,
          targetLabel: `${currency} ${minorToDecimal(amount)}`,
          after: { amountMinor: String(amount), currency },
        });

        return created;
      }, TRANSACTION_OPTIONS)
      .catch((error: unknown) => {
        // The index on the key is the last guard: the same key in two currencies takes two locks.
        throw isUniqueViolation(error) ? new RequestKeyReusedError() : error;
      });

    return toPayoutView(payout);
  }

  /** Only while Mela hasn't approved it: the money goes straight back to what is available. */
  async cancel(id: string): Promise<BankPayout> {
    const { organizationId } = this.tenant;

    await this.prisma.$transaction(async (transaction) => {
      const payout = isUuid(id) ? await this.payouts.find(id, transaction) : null;

      if (payout?.organizationId !== organizationId) {
        throw new PayoutNotFoundError();
      }

      const now = this.clock.now();
      const isWaiting =
        payout.status === 'REQUESTED' &&
        (await this.payouts.move(transaction, id, 'REQUESTED', {
          status: 'CANCELLED',
          cancelledAt: now,
        }));

      // An owner takes back only what Mela hasn't approved; after that, staff cancel it.
      if (!isWaiting) {
        throw new PayoutNotMovableError(payout.status, 'CANCELLED');
      }

      await this.ledger.recordPayoutReturned(transaction, payout, now);
      await this.audit.record(transaction, {
        organizationId,
        action: 'PAYOUT_CANCELLED',
        targetId: id,
        targetLabel: `${payout.currency.trim()} ${minorToDecimal(payout.amountMinor)}`,
        after: { amountMinor: String(payout.amountMinor), currency: payout.currency.trim() },
      });
    }, TRANSACTION_OPTIONS);

    const payout = await this.payouts.find(id);

    if (!payout) {
      throw new PayoutNotFoundError();
    }

    return toPayoutView(payout);
  }
}
