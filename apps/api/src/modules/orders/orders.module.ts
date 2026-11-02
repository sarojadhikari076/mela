import { Module } from '@nestjs/common';

import { EventsModule } from '../events/index.js';
import { OrdersController } from './api/orders.controller.js';
import { OrderChangesService } from './application/order-changes.service.js';
import { OrdersService } from './application/orders.service.js';
import { OrdersReaderRepository } from './infrastructure/orders-reader.repository.js';
import { OrdersRepository } from './infrastructure/orders.repository.js';

@Module({
  imports: [EventsModule],
  controllers: [OrdersController],
  providers: [OrderChangesService, OrdersReaderRepository, OrdersRepository, OrdersService],
  exports: [OrdersRepository],
})
export class OrdersModule {}
