import { Module } from '@nestjs/common';

import { InvoicesModule } from '../invoices/index.js';
import { OrdersModule } from '../orders/index.js';
import { PayoutsModule } from '../payouts/index.js';

import { PaidOrders } from './application/paid-orders.js';

/**
 * The one writer of a paid order, for every seller (decision 1077). Its own module, because the
 * ledger and invoices it writes to already depend on `orders`, so it can't live there.
 */
@Module({
  imports: [OrdersModule, PayoutsModule, InvoicesModule],
  providers: [PaidOrders],
  exports: [PaidOrders],
})
export class PaidOrdersModule {}
