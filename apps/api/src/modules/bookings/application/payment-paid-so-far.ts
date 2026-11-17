import { Injectable } from '@nestjs/common';

import type { TenantTransaction } from '#core/tenancy/tenant-prisma.service.js';

import { PaidSoFar } from './paid-so-far.js';

/**
 * What a family has paid towards a booking: money a cashier has seen arrive, never a payment only
 * recorded nor one voided (decisions 724 and 725). Quote acceptance and the payment's own
 * confirmation both ask it.
 */
@Injectable()
export class SeenPaymentsPaidSoFar extends PaidSoFar {
  async paidFor(transaction: TenantTransaction, bookingId: string): Promise<number> {
    const { _sum } = await transaction.bookingPayment.aggregate({
      where: { bookingId, status: 'CONFIRMED' },
      _sum: { amountMinor: true },
    });

    return _sum.amountMinor ?? 0;
  }
}
