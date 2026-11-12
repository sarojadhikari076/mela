import { Module } from '@nestjs/common';

import { EventsModule } from '../events/index.js';
import { MessagingModule } from '../messaging/index.js';
import { OrganizationsModule } from '../organizations/index.js';

import { OrdersController } from './api/orders.controller.js';
import { OrderChangesService } from './application/order-changes.service.js';
import { OrderTimeline } from './application/order-timeline.service.js';
import { OrdersService } from './application/orders.service.js';
import { SalesService } from './application/sales.service.js';
import { GuestOrdersRepository } from './infrastructure/guest-orders.repository.js';
import { OrdersReaderRepository } from './infrastructure/orders-reader.repository.js';
import { OrdersRepository } from './infrastructure/orders.repository.js';
import { SalesReaderRepository } from './infrastructure/sales-reader.repository.js';

@Module({
  imports: [EventsModule, MessagingModule, OrganizationsModule],
  controllers: [OrdersController],
  providers: [
    GuestOrdersRepository,
    OrderChangesService,
    OrdersReaderRepository,
    SalesReaderRepository,
    OrdersRepository,
    OrdersService,
    OrderTimeline,
    SalesService,
  ],
  exports: [GuestOrdersRepository, OrdersRepository, OrderTimeline],
})
export class OrdersModule {}
