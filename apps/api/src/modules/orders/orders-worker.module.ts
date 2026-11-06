import { Module } from '@nestjs/common';

import { OrderTimeline } from './application/order-timeline.service.js';
import { OrdersRepository } from './infrastructure/orders.repository.js';

/** The worker's side of orders. It has no controllers, so no HTTP code loads here. */
@Module({
  providers: [OrdersRepository, OrderTimeline],
  exports: [OrdersRepository, OrderTimeline],
})
export class OrdersWorkerModule {}
