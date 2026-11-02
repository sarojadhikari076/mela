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
  audienceListSchema,
  eventSalesListSchema,
  listAudienceQuerySchema,
  listOrdersQuerySchema,
  listOrganizationOrdersQuerySchema,
  ORDER_READER_ROLES,
  orderDetailSchema,
  orderListSchema,
  problemSchema,
  salesSummarySchema,
  salesTrendQuerySchema,
  salesTrendSchema,
  ticketSalesSchema,
} from '@ticketpulse/contracts';
import type {
  AudienceList,
  EventSalesList,
  OrderDetail,
  OrderList,
  SalesSummary,
  SalesTrend,
  TicketSales,
} from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
import { OrdersService } from '../application/orders.service.js';

class ListOrdersQueryDto extends createZodDto(listOrdersQuerySchema) {}
class ListOrganizationOrdersQueryDto extends createZodDto(listOrganizationOrdersQuerySchema) {}
class ListAudienceQueryDto extends createZodDto(listAudienceQuerySchema) {}
class SalesTrendQueryDto extends createZodDto(salesTrendQuerySchema) {}
class OrderListDto extends createZodDto(orderListSchema) {}
class OrderDetailDto extends createZodDto(orderDetailSchema) {}
class SalesSummaryDto extends createZodDto(salesSummarySchema) {}
class SalesTrendDto extends createZodDto(salesTrendSchema) {}
class TicketSalesDto extends createZodDto(ticketSalesSchema) {}
class EventSalesListDto extends createZodDto(eventSalesListSchema) {}
class AudienceListDto extends createZodDto(audienceListSchema) {}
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

  @Get('sales/trend')
  @RequireRole(...ORDER_READER_ROLES)
  @ZodResponse({ type: SalesTrendDto })
  trend(@Query() query: SalesTrendQueryDto): Promise<SalesTrend> {
    return this.orders.trend(null, undefined, query);
  }

  @Get('sales/events')
  @RequireRole(...ORDER_READER_ROLES)
  @ZodResponse({ type: EventSalesListDto })
  salesByEvent(): Promise<EventSalesList> {
    return this.orders.salesByEvent();
  }

  @Get('orders')
  @RequireRole(...ORDER_READER_ROLES)
  @ZodResponse({ type: OrderListDto })
  listAll(@Query() query: ListOrganizationOrdersQueryDto): Promise<OrderList> {
    return this.orders.listAcrossEvents(query);
  }

  @Get('audience')
  @RequireRole(...ORDER_READER_ROLES)
  @ZodResponse({ type: AudienceListDto })
  audience(@Query() query: ListAudienceQueryDto): Promise<AudienceList> {
    return this.orders.audience(query);
  }

  @Get('events/:eventId/sales')
  @RequireRole(...ORDER_READER_ROLES)
  @ZodResponse({ type: SalesSummaryDto })
  eventSales(@Param('eventId') eventId: string): Promise<SalesSummary> {
    return this.orders.eventSales(eventId);
  }

  @Get('events/:eventId/sales/trend')
  @RequireRole(...ORDER_READER_ROLES)
  @ZodResponse({ type: SalesTrendDto })
  eventTrend(
    @Param('eventId') eventId: string,
    @Query() query: SalesTrendQueryDto,
  ): Promise<SalesTrend> {
    return this.orders.eventTrend(eventId, query);
  }

  @Get('events/:eventId/ticket-types/:ticketTypeId/sales')
  @RequireRole(...ORDER_READER_ROLES)
  @ZodResponse({ type: TicketSalesDto })
  ticketSales(
    @Param('eventId') eventId: string,
    @Param('ticketTypeId') ticketTypeId: string,
  ): Promise<TicketSales> {
    return this.orders.ticketSales(eventId, ticketTypeId);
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
