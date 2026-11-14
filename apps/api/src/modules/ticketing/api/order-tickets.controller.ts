import { orderTicketsSchema, ticketAttendeeSchema, type OrderTickets } from '@mela/contracts';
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
  StreamableFile,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiCookieAuth,
  ApiHeader,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiParam,
  ApiProduces,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { KeptFromStaff, Public, RequireAbility } from '#core/authorization/policy.js';
import { parseVersion } from '#core/http/if-match.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { ORDER_EMAIL_LIMIT, ORDER_LOOKUP_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { OrderTicketsService } from '../application/order-tickets.service.js';

const TOKEN_HEADER = 'x-order-token';
const PDF = 'application/pdf';

function asPdf(pdf: Buffer, code: string): StreamableFile {
  return new StreamableFile(pdf, { type: PDF, disposition: `attachment; filename="${code}.pdf"` });
}

class OrderTicketsDto extends createZodDto(orderTicketsSchema) {}
class TicketAttendeeDto extends createZodDto(ticketAttendeeSchema) {}

/** Public, because guests have no accounts. The signed token proves the order is theirs. */
@ApiTags('Orders')
@ApiProblems('notFound')
@Throttle(ORDER_LOOKUP_LIMIT)
@Controller('orders')
export class OrderTicketsController {
  constructor(private readonly orderTickets: OrderTicketsService) {}

  @Get(':code')
  @Public()
  @Header('Cache-Control', 'no-store')
  @ApiHeader({ name: TOKEN_HEADER, required: true })
  @ZodResponse({ type: OrderTicketsDto })
  find(
    @Param('code') code: string,
    @Headers(TOKEN_HEADER) token: string | undefined,
  ): Promise<OrderTickets> {
    return this.orderTickets.find(code, token);
  }

  @Get(':code/tickets.pdf')
  @Public()
  @Header('Cache-Control', 'no-store')
  @ApiHeader({ name: TOKEN_HEADER, required: true })
  @ApiProduces(PDF)
  @ApiQuery({ name: 'format', required: false, enum: ['a4', 'receipt'] })
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  async pdf(
    @Param('code') code: string,
    @Headers(TOKEN_HEADER) token: string | undefined,
    @Query('format') format?: string,
  ): Promise<StreamableFile> {
    // Receipt width for a counter's thermal printer (decision 458); A4 for anything else.
    const layout = format === 'receipt' ? 'receipt' : 'a4';

    return asPdf(await this.orderTickets.pdf(code, token, layout), code);
  }
}

@ApiTags('Orders')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('notFound')
@Controller('organizations/:orgId/orders')
export class OrganizationOrderTicketsController {
  constructor(private readonly orderTickets: OrderTicketsService) {}

  @Get(':orderId/tickets.pdf')
  @KeptFromStaff()
  @RequireAbility('write', 'Order')
  @Header('Cache-Control', 'no-store')
  @ApiProduces(PDF)
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  async pdf(@Param('orderId') orderId: string): Promise<StreamableFile> {
    return asPdf(await this.orderTickets.pdfForOrganizer(orderId), 'tickets');
  }

  @Patch(':orderId/tickets/:ticketId')
  @RequireAbility('write', 'Order')
  @HttpCode(204)
  @ApiNoContentResponse()
  updateAttendee(
    @Param('orderId') orderId: string,
    @Param('ticketId') ticketId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() body: TicketAttendeeDto,
  ): Promise<void> {
    return this.orderTickets.updateAttendee(orderId, ticketId, parseVersion(ifMatch), body);
  }

  /** Goes to the address saved on the ticket, so the change that set it is on record first. */
  @Post(':orderId/tickets/:ticketId/send')
  @RequireAbility('write', 'Order')
  @Throttle(ORDER_EMAIL_LIMIT)
  @HttpCode(202)
  @ApiAcceptedResponse()
  sendToAttendee(
    @Param('orderId') orderId: string,
    @Param('ticketId') ticketId: string,
  ): Promise<void> {
    return this.orderTickets.sendToAttendee(orderId, ticketId);
  }
}
