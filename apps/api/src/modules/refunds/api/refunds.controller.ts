import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiNoContentResponse, ApiParam, ApiTags } from '@nestjs/swagger';
import {
  cancelOrderSchema,
  createRefundSchema,
  refundQuoteSchema,
  refundSchema,
  refundSelectionSchema,
} from '@ticketpulse/contracts';
import type { Refund, RefundQuote } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { AllowWhileSuspended, RequireAbility } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { RefundsService } from '../application/refunds.service.js';

class CreateRefundDto extends createZodDto(createRefundSchema) {}
class RefundSelectionDto extends createZodDto(refundSelectionSchema) {}
class CancelOrderDto extends createZodDto(cancelOrderSchema) {}
class RefundDto extends createZodDto(refundSchema) {}
class RefundQuoteDto extends createZodDto(refundQuoteSchema) {}

@ApiTags('Orders')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'forbidden', 'notFound')
// Buyers' money and paid entry don't wait on a suspension. Decision 272.
@AllowWhileSuspended()
@Controller('organizations/:orgId/orders/:orderId')
export class RefundsController {
  constructor(private readonly refunds: RefundsService) {}

  @Post('refunds/quote')
  @RequireAbility('refund', 'Order')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: RefundQuoteDto })
  quote(@Param('orderId') orderId: string, @Body() body: RefundSelectionDto): Promise<RefundQuote> {
    return this.refunds.quote(orderId, body);
  }

  @Post('refunds')
  @RequireAbility('refund', 'Order')
  @ZodResponse({ status: 201, type: RefundDto })
  create(@Param('orderId') orderId: string, @Body() body: CreateRefundDto): Promise<Refund> {
    return this.refunds.request(orderId, body);
  }

  @Post('cancel')
  @RequireAbility('refund', 'Order')
  @HttpCode(204)
  @ApiNoContentResponse()
  cancel(@Param('orderId') orderId: string, @Body() body: CancelOrderDto): Promise<void> {
    return this.refunds.cancel(orderId, body);
  }
}
