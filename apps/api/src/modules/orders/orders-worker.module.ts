import { Module } from '@nestjs/common';

import { OrderTimeline } from './application/order-timeline.service.js';
import { GuestOrdersRepository } from './infrastructure/guest-orders.repository.js';
import { OrdersRepository } from './infrastructure/orders.repository.js';

/** The worker's side of orders. It has no controllers, so no HTTP code loads here. */
@Module({
  providers: [GuestOrdersRepository, OrdersRepository, OrderTimeline],
  exports: [GuestOrdersRepository, OrdersRepository, OrderTimeline],
})
export class OrdersWorkerModule {}
