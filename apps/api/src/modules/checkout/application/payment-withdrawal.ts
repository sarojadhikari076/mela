import { Injectable } from '@nestjs/common';

import { PaymentProviders, storedPayment } from '../../payments/index.js';
import { PaymentInProgressError } from '../domain/checkout-errors.js';
import {
  CheckoutsRepository,
  type CheckoutRecord,
} from '../infrastructure/checkouts.repository.js';

/**
 * Takes back a payment before anything that changes the price is saved: a promo code, the number
 * tickets are texted to, or whether they are texted at all. The provider's amount and ours must
 * never differ, or a buyer pays and is refunded instead of getting an order.
 */
@Injectable()
export class PaymentWithdrawal {
  constructor(
    private readonly checkouts: CheckoutsRepository,
    private readonly providers: PaymentProviders,
  ) {}

  /**
   * Asked of the account the payment was made on, even if the organiser has reconnected since.
   * A provider refuses once money is moving, and then the price has to stand.
   */
  async withdraw(record: CheckoutRecord): Promise<void> {
    const payment = storedPayment(record);

    if (!payment) {
      return;
    }

    if (!(await this.providers.get(payment.provider).cancelPayment(payment))) {
      throw new PaymentInProgressError();
    }

    await this.checkouts.clearPayment(record.organizationId, record.id);
  }
}
