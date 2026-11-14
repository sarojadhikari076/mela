import {
  attendeeListSchema,
  audienceListSchema,
  eventSalesListSchema,
  exportOrdersQuerySchema,
  listAttendeesQuerySchema,
  listAudienceQuerySchema,
  listOrdersQuerySchema,
  listOrganizationOrdersQuerySchema,
  orderDetailSchema,
  orderListSchema,
  salesSummarySchema,
  salesQuerySchema,
  salesTrendQuerySchema,
  salesTrendSchema,
  sensitiveAnswersSchema,
  ticketSalesSchema,
  updateOrderBuyerSchema,
} from '@mela/contracts';
import type {
  AttendeeList,
  AudienceList,
  EventSalesList,
  OrderDetail,
  OrderList,
  SalesSummary,
  SalesTrend,
  SensitiveAnswers,
  TicketSales,
} from '@mela/contracts';
import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiCookieAuth,
  ApiOkResponse,
  ApiParam,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { KeptFromStaff, RequireAbility } from '#core/authorization/policy.js';
import { parseVersion } from '#core/http/if-match.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { ORDER_EMAIL_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { OrderChangesService } from '../application/order-changes.service.js';
import { OrdersService } from '../application/orders.service.js';
import { SalesService } from '../application/sales.service.js';

class ListOrdersQueryDto extends createZodDto(listOrdersQuerySchema) {}
class ListOrganizationOrdersQueryDto extends createZodDto(listOrganizationOrdersQuerySchema) {}
class ListAudienceQueryDto extends createZodDto(listAudienceQuerySchema) {}
class ListAttendeesQueryDto extends createZodDto(listAttendeesQuerySchema) {}
class AttendeeListDto extends createZodDto(attendeeListSchema) {}
class ExportOrdersQueryDto extends createZodDto(exportOrdersQuerySchema) {}
class SalesQueryDto extends createZodDto(salesQuerySchema) {}
class SalesTrendQueryDto extends createZodDto(salesTrendQuerySchema) {}
class OrderListDto extends createZodDto(orderListSchema) {}
class OrderDetailDto extends createZodDto(orderDetailSchema) {}
class SensitiveAnswersDto extends createZodDto(sensitiveAnswersSchema) {}
class SalesSummaryDto extends createZodDto(salesSummarySchema) {}
class SalesTrendDto extends createZodDto(salesTrendSchema) {}
class TicketSalesDto extends createZodDto(ticketSalesSchema) {}
class EventSalesListDto extends createZodDto(eventSalesListSchema) {}
class AudienceListDto extends createZodDto(audienceListSchema) {}
class UpdateOrderBuyerDto extends createZodDto(updateOrderBuyerSchema) {}

@ApiTags('Orders')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@Controller('organizations/:orgId')
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly figures: SalesService,
    private readonly changes: OrderChangesService,
  ) {}

  @Get('sales')
  @RequireAbility('read', 'Order')
  @ZodResponse({ type: SalesSummaryDto })
  sales(@Query() query: SalesQueryDto): Promise<SalesSummary> {
    return this.figures.organizationSales(query);
  }

  @Get('sales/trend')
  @RequireAbility('read', 'Order')
  @ZodResponse({ type: SalesTrendDto })
  trend(@Query() query: SalesTrendQueryDto): Promise<SalesTrend> {
    return this.figures.organizationTrend(query);
  }

  @Get('sales/events')
  @RequireAbility('read', 'Order')
  @ZodResponse({ type: EventSalesListDto })
  salesByEvent(): Promise<EventSalesList> {
    return this.figures.salesByEvent();
  }

  @Get('sales/events/export')
  @KeptFromStaff()
  @RequireAbility('read', 'Order')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  exportSalesByEvent(): Promise<string> {
    return this.figures.exportSalesByEvent();
  }

  @Get('orders')
  @RequireAbility('read', 'Order')
  @ZodResponse({ type: OrderListDto })
  listAll(@Query() query: ListOrganizationOrdersQueryDto): Promise<OrderList> {
    return this.orders.listAcrossEvents(query);
  }

  @Get('audience')
  @RequireAbility('read', 'Order')
  @ZodResponse({ type: AudienceListDto })
  audience(@Query() query: ListAudienceQueryDto): Promise<AudienceList> {
    return this.figures.audience(query);
  }

  @Get('events/:eventId/sales')
  @RequireAbility('read', 'Order')
  @ZodResponse({ type: SalesSummaryDto })
  eventSales(@Param('eventId') eventId: string): Promise<SalesSummary> {
    return this.figures.eventSales(eventId);
  }

  @Get('events/:eventId/sales/trend')
  @RequireAbility('read', 'Order')
  @ZodResponse({ type: SalesTrendDto })
  eventTrend(
    @Param('eventId') eventId: string,
    @Query() query: SalesTrendQueryDto,
  ): Promise<SalesTrend> {
    return this.figures.eventTrend(eventId, query);
  }

  @Get('events/:eventId/ticket-types/:ticketTypeId/sales')
  @RequireAbility('read', 'Order')
  @ZodResponse({ type: TicketSalesDto })
  ticketSales(
    @Param('eventId') eventId: string,
    @Param('ticketTypeId') ticketTypeId: string,
  ): Promise<TicketSales> {
    return this.figures.ticketSales(eventId, ticketTypeId);
  }

  @Get('events/:eventId/orders')
  @RequireAbility('read', 'Order')
  @ZodResponse({ type: OrderListDto })
  list(@Param('eventId') eventId: string, @Query() query: ListOrdersQueryDto): Promise<OrderList> {
    return this.orders.list(eventId, query);
  }

  @Get('orders/export')
  @KeptFromStaff()
  @RequireAbility('read', 'Order')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  exportOrders(@Query() query: ExportOrdersQueryDto): Promise<string> {
    return this.orders.exportCsv(query);
  }

  @Get('events/:eventId/attendees')
  @RequireAbility('read', 'Order')
  @ZodResponse({ type: AttendeeListDto })
  attendees(
    @Param('eventId') eventId: string,
    @Query() query: ListAttendeesQueryDto,
  ): Promise<AttendeeList> {
    return this.orders.attendees(eventId, query);
  }

  @Get('events/:eventId/attendees/export')
  @KeptFromStaff()
  @RequireAbility('read', 'Order')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  exportAttendees(@Param('eventId') eventId: string): Promise<string> {
    return this.orders.exportAttendees(eventId);
  }

  @Get('orders/:orderId')
  @RequireAbility('read', 'Order')
  @ZodResponse({ type: OrderDetailDto })
  find(@Param('orderId') orderId: string): Promise<OrderDetail> {
    return this.orders.find(orderId);
  }

  @Patch('orders/:orderId')
  @RequireAbility('write', 'Order')
  @ZodResponse({ type: OrderDetailDto })
  updateBuyer(
    @Param('orderId') orderId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() body: UpdateOrderBuyerDto,
  ): Promise<OrderDetail> {
    return this.changes.updateBuyer(orderId, parseVersion(ifMatch), body);
  }

  /** Goes to the address on the order, so nobody can point a ticket at a stranger from here. */
  @Post('orders/:orderId/resend-email')
  @RequireAbility('write', 'Order')
  @Throttle(ORDER_EMAIL_LIMIT)
  @HttpCode(202)
  @ApiAcceptedResponse()
  resendEmail(@Param('orderId') orderId: string): Promise<void> {
    return this.changes.resendEmail(orderId);
  }

  /** Its own route, so the policy on health-related answers is written on it. See doc 09. */
  @Get('orders/:orderId/sensitive-answers')
  @RequireAbility('read', 'SensitiveAnswer')
  @ZodResponse({ type: SensitiveAnswersDto })
  sensitiveAnswers(@Param('orderId') orderId: string): Promise<SensitiveAnswers> {
    return this.orders.sensitiveAnswers(orderId);
  }
}
