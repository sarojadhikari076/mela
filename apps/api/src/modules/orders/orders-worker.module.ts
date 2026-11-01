import { Module } from '@nestjs/common';

import { OrdersRepository } from './infrastructure/orders.repository.js';

/** The worker's side of orders. It has no controllers, so no HTTP code loads here. */
@Module({ providers: [OrdersRepository], exports: [OrdersRepository] })
export class OrdersWorkerModule {}
