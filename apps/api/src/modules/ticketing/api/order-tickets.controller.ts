import { Throttle } from '@nestjs/throttler';
import { Controller, Get, Header, Headers, Param } from '@nestjs/common';
import { ApiHeader, ApiNotFoundResponse, ApiTags } from '@nestjs/swagger';
import { orderTicketsSchema, problemSchema, type OrderTickets } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '../../../core/authorization/policy.js';
import { ORDER_LOOKUP_LIMIT } from '../../../core/rate-limit/rate-limit.module.js';
import { OrderTicketsService } from '../application/order-tickets.service.js';

const TOKEN_HEADER = 'x-order-token';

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
}
