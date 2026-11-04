import { Throttle } from '@nestjs/throttler';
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
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  attendeeListSchema,
  audienceListSchema,
  eventSalesListSchema,
  exportOrdersQuerySchema,
  listAttendeesQuerySchema,
  listAudienceQuerySchema,
  listOrdersQuerySchema,
  listOrganizationOrdersQuerySchema,
  ORDER_EDITOR_ROLES,
  ORDER_READER_ROLES,
  orderDetailSchema,
  orderListSchema,
  problemSchema,
  salesSummarySchema,
  salesTrendQuerySchema,
  salesTrendSchema,
  SENSITIVE_ANSWER_ROLES,
  sensitiveAnswersSchema,
  ticketSalesSchema,
  updateOrderBuyerSchema,
} from '@ticketpulse/contracts';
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
} from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
import { parseVersion } from '../../../core/http/if-match.js';
import { ORDER_EMAIL_LIMIT } from '../../../core/rate-limit/rate-limit.module.js';
import { OrderChangesService } from '../application/order-changes.service.js';
import { OrdersService } from '../application/orders.service.js';

class ListOrdersQueryDto extends createZodDto(listOrdersQuerySchema) {}
class ListOrganizationOrdersQueryDto extends createZodDto(listOrganizationOrdersQuerySchema) {}
class ListAudienceQueryDto extends createZodDto(listAudienceQuerySchema) {}
class ListAttendeesQueryDto extends createZodDto(listAttendeesQuerySchema) {}
class AttendeeListDto extends createZodDto(attendeeListSchema) {}
class ExportOrdersQueryDto extends createZodDto(exportOrdersQuerySchema) {}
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
class OrderProblemDto extends createZodDto(problemSchema) {}

@ApiTags('Orders')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiUnauthorizedResponse({ type: OrderProblemDto.Output })
@ApiForbiddenResponse({ type: OrderProblemDto.Output })
@ApiNotFoundResponse({ type: OrderProblemDto.Output })
@Controller('organizations/:orgId')
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly changes: OrderChangesService,
  ) {}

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

  @Get('sales/events/export')
  @RequireRole(...ORDER_READER_ROLES)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  exportSalesByEvent(): Promise<string> {
    return this.orders.exportSalesByEvent();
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

  @Get('orders/export')
  @RequireRole(...ORDER_READER_ROLES)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  exportOrders(@Query() query: ExportOrdersQueryDto): Promise<string> {
    return this.orders.exportCsv(query);
  }

  @Get('events/:eventId/attendees')
  @RequireRole(...ORDER_READER_ROLES)
  @ZodResponse({ type: AttendeeListDto })
  attendees(
    @Param('eventId') eventId: string,
    @Query() query: ListAttendeesQueryDto,
  ): Promise<AttendeeList> {
    return this.orders.attendees(eventId, query);
  }

  @Get('events/:eventId/attendees/export')
  @RequireRole(...ORDER_READER_ROLES)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  exportAttendees(@Param('eventId') eventId: string): Promise<string> {
    return this.orders.exportAttendees(eventId);
  }

  @Get('orders/:orderId')
  @RequireRole(...ORDER_READER_ROLES)
  @ZodResponse({ type: OrderDetailDto })
  find(@Param('orderId') orderId: string): Promise<OrderDetail> {
    return this.orders.find(orderId);
  }

  @Patch('orders/:orderId')
  @RequireRole(...ORDER_EDITOR_ROLES)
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
  @RequireRole(...ORDER_EDITOR_ROLES)
  @Throttle(ORDER_EMAIL_LIMIT)
  @HttpCode(202)
  resendEmail(@Param('orderId') orderId: string): Promise<void> {
    return this.changes.resendEmail(orderId);
  }

  /** Its own route, so the policy on health-related answers is written on it. See doc 09. */
  @Get('orders/:orderId/sensitive-answers')
  @RequireRole(...SENSITIVE_ANSWER_ROLES)
  @ZodResponse({ type: SensitiveAnswersDto })
  sensitiveAnswers(@Param('orderId') orderId: string): Promise<SensitiveAnswers> {
    return this.orders.sensitiveAnswers(orderId);
  }
}
