import {
  isUuid,
  REFUND_BY_HAND_DAYS,
  SUPPORTED_CURRENCIES,
  PAYMENT_PROVIDERS,
  type ListRefundsByHandQuery,
  type MarkRefundFailed,
  type MarkRefundSent,
  type RefundByHand,
  type RefundByHandList,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { AuditLog } from '#core/audit/audit-log.js';
import { toPage } from '#core/http/pagination.js';
import { Clock } from '#core/time/clock.js';

import { PlatformAuditRepository } from '../../platform-admin/index.js';
import { RefundNotWaitingError } from '../domain/refund-errors.js';
import {
  RefundsByHandRepository,
  type RefundByHandRow,
} from '../infrastructure/refunds-by-hand.repository.js';

import { RefundSettlement } from './refund-settlement.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const currencySchema = z.enum(SUPPORTED_CURRENCIES);
const providerSchema = z.enum(PAYMENT_PROVIDERS);

function toView(row: RefundByHandRow): RefundByHand {
  return {
    id: row.id,
    status: row.status,
    amount: { amountMinor: row.amountMinor, currency: currencySchema.parse(row.currency.trim()) },
    provider: providerSchema.parse(row.order.paymentProvider),
    paymentReference: row.order.paymentReference ?? '',
    order: { id: row.order.id, code: row.order.code },
    organization: row.event.organization,
    event: { id: row.event.id, name: row.event.name },
    buyer: {
      name: `${row.order.firstName} ${row.order.lastName}`.trim(),
      email: row.order.email,
      phone: row.order.phone,
    },
    createdAt: row.createdAt.toISOString(),
    dueAt: new Date(row.createdAt.getTime() + REFUND_BY_HAND_DAYS * DAY_MS).toISOString(),
    handReference: row.handReference,
    handledByName: row.handledByName,
    finishedAt: row.finishedAt?.toISOString() ?? null,
    failureReason: row.failureReason,
  };
}

/**
 * Mela staff's queue of refunds sent by hand (decision 465). Marking one sent hands it to the same
 * settlement any provider's answer goes through, so its tickets, the order, the buyer's email and
 * the organiser's ledger all follow as for any refund. The platform log says who and with what
 * reference, in the transaction that records it.
 */
@Injectable()
export class RefundsByHand {
  constructor(
    private readonly refunds: RefundsByHandRepository,
    private readonly settlement: RefundSettlement,
    private readonly log: PlatformAuditRepository,
    private readonly audit: AuditLog,
    private readonly clock: Clock,
  ) {}

  async list(query: ListRefundsByHandQuery): Promise<RefundByHandList> {
    const { rows, total } = await this.refunds.list(query);

    return toPage(rows.map(toView), total, query);
  }

  async markSent(id: string, { reference }: MarkRefundSent): Promise<RefundByHand> {
    const row = await this.waiting(id);

    await this.refunds.recordHandling(id, {
      handReference: reference,
      handledByName: this.audit.actorName,
      handledAt: this.clock.now(),
      record: (transaction) =>
        this.log.record(transaction, {
          action: 'REFUND_SENT_BY_HAND',
          targetType: 'ORGANIZATION',
          targetId: row.event.organization.id,
          targetLabel: `${row.order.code} · ${row.event.organization.name}`,
          details: { refundId: id, reference },
        }),
    });
    await this.settlement.settle(id, { status: 'succeeded', failureReason: null });

    return this.view(id);
  }

  async markFailed(id: string, { reason }: MarkRefundFailed): Promise<RefundByHand> {
    const row = await this.waiting(id);

    await this.refunds.recordHandling(id, {
      handReference: null,
      handledByName: this.audit.actorName,
      handledAt: this.clock.now(),
      record: (transaction) =>
        this.log.record(transaction, {
          action: 'REFUND_BY_HAND_FAILED',
          targetType: 'ORGANIZATION',
          targetId: row.event.organization.id,
          targetLabel: `${row.order.code} · ${row.event.organization.name}`,
          reason,
          details: { refundId: id },
        }),
    });
    await this.settlement.settle(id, { status: 'failed', failureReason: reason });

    return this.view(id);
  }

  private async waiting(id: string): Promise<RefundByHandRow> {
    const row = isUuid(id) ? await this.refunds.find(id) : null;

    if (!row || row.status !== 'PENDING') {
      throw new RefundNotWaitingError();
    }

    return row;
  }

  private async view(id: string): Promise<RefundByHand> {
    const row = await this.refunds.find(id);

    if (!row) {
      throw new RefundNotWaitingError();
    }

    return toView(row);
  }
}
