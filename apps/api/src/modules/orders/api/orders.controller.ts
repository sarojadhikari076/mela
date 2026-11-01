import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  listOrdersQuerySchema,
  ORDER_READER_ROLES,
  orderDetailSchema,
  orderListSchema,
  problemSchema,
  salesSummarySchema,
} from '@ticketpulse/contracts';
import type { OrderDetail, OrderList, SalesSummary } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
import { OrdersService } from '../application/orders.service.js';

class ListOrdersQueryDto extends createZodDto(listOrdersQuerySchema) {}
class OrderListDto extends createZodDto(orderListSchema) {}
class OrderDetailDto extends createZodDto(orderDetailSchema) {}
class SalesSummaryDto extends createZodDto(salesSummarySchema) {}
class OrderProblemDto extends createZodDto(problemSchema) {}

@ApiTags('Orders')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiUnauthorizedResponse({ type: OrderProblemDto.Output })
@ApiForbiddenResponse({ type: OrderProblemDto.Output })
@ApiNotFoundResponse({ type: OrderProblemDto.Output })
@Controller('organizations/:orgId')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get('sales')
  @RequireRole(...ORDER_READER_ROLES)
  @ZodResponse({ type: SalesSummaryDto })
  sales(): Promise<SalesSummary> {
    return this.orders.sales(null);
  }

  @Get('events/:eventId/sales')
  @RequireRole(...ORDER_READER_ROLES)
  @ZodResponse({ type: SalesSummaryDto })
  eventSales(@Param('eventId') eventId: string): Promise<SalesSummary> {
    return this.orders.eventSales(eventId);
  }

  @Get('events/:eventId/orders')
  @RequireRole(...ORDER_READER_ROLES)
  @ZodResponse({ type: OrderListDto })
  list(@Param('eventId') eventId: string, @Query() query: ListOrdersQueryDto): Promise<OrderList> {
    return this.orders.list(eventId, query);
  }

  @Get('events/:eventId/orders/:orderId')
  @RequireRole(...ORDER_READER_ROLES)
  @ZodResponse({ type: OrderDetailDto })
  find(@Param('eventId') eventId: string, @Param('orderId') orderId: string): Promise<OrderDetail> {
    return this.orders.find(eventId, orderId);
  }
}
