import { Module } from '@nestjs/common';

import { OrdersRepository } from './infrastructure/orders.repository.js';

@Module({ providers: [OrdersRepository], exports: [OrdersRepository] })
export class OrdersModule {}
