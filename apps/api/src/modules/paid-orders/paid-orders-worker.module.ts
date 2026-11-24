import { Module } from '@nestjs/common';

import { InvoicesWorkerModule } from '../invoices/index.js';
import { OrdersWorkerModule } from '../orders/index.js';
import { PayoutsWorkerModule } from '../payouts/index.js';

import { PaidOrders } from './application/paid-orders.js';

/** The same writer for the worker, where reconciliation and guest imports complete orders. */
@Module({
  imports: [OrdersWorkerModule, PayoutsWorkerModule, InvoicesWorkerModule],
  providers: [PaidOrders],
  exports: [PaidOrders],
})
export class PaidOrdersWorkerModule {}
