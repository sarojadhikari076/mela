import { Throttle } from '@nestjs/throttler';
import { Controller, Get, Header, Headers, Param, StreamableFile } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import {
  ORDER_EDITOR_ROLES,
  orderTicketsSchema,
  problemSchema,
  type OrderTickets,
} from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public, RequireRole } from '../../../core/authorization/policy.js';
import { ORDER_LOOKUP_LIMIT } from '../../../core/rate-limit/rate-limit.module.js';
import { OrderTicketsService } from '../application/order-tickets.service.js';

const TOKEN_HEADER = 'x-order-token';
const PDF = 'application/pdf';

function asPdf(pdf: Buffer, code: string): StreamableFile {
  return new StreamableFile(pdf, { type: PDF, disposition: `attachment; filename="${code}.pdf"` });
}

class OrderTicketsDto extends createZodDto(orderTicketsSchema) {}
class OrderProblemDto extends createZodDto(problemSchema) {}

/** Public, because guests have no accounts. The signed token proves the order is theirs. */
@ApiTags('Orders')
@ApiNotFoundResponse({ type: OrderProblemDto.Output })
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
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  async pdf(
    @Param('code') code: string,
    @Headers(TOKEN_HEADER) token: string | undefined,
  ): Promise<StreamableFile> {
    return asPdf(await this.orderTickets.pdf(code, token), code);
  }
}

@ApiTags('Orders')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiNotFoundResponse({ type: OrderProblemDto.Output })
@Controller('organizations/:orgId/orders')
export class OrganizationOrderTicketsController {
  constructor(private readonly orderTickets: OrderTicketsService) {}

  @Get(':orderId/tickets.pdf')
  @RequireRole(...ORDER_EDITOR_ROLES)
  @Header('Cache-Control', 'no-store')
  @ApiProduces(PDF)
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  async pdf(@Param('orderId') orderId: string): Promise<StreamableFile> {
    return asPdf(await this.orderTickets.pdfForOrganizer(orderId), 'tickets');
  }
}
