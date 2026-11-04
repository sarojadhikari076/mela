import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  cancelOrderSchema,
  createRefundSchema,
  ORDER_REFUND_ROLES,
  problemSchema,
  refundQuoteSchema,
  refundSchema,
  refundSelectionSchema,
} from '@ticketpulse/contracts';
import type { Refund, RefundQuote } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { AllowWhileSuspended, RequireRole } from '../../../core/authorization/policy.js';
import { RefundsService } from '../application/refunds.service.js';

class CreateRefundDto extends createZodDto(createRefundSchema) {}
class RefundSelectionDto extends createZodDto(refundSelectionSchema) {}
class CancelOrderDto extends createZodDto(cancelOrderSchema) {}
class RefundDto extends createZodDto(refundSchema) {}
class RefundQuoteDto extends createZodDto(refundQuoteSchema) {}
class RefundProblemDto extends createZodDto(problemSchema) {}

@ApiTags('Orders')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiUnauthorizedResponse({ type: RefundProblemDto.Output })
@ApiForbiddenResponse({ type: RefundProblemDto.Output })
@ApiNotFoundResponse({ type: RefundProblemDto.Output })
// Buyers' money and paid entry don't wait on a suspension. Decision 272.
@AllowWhileSuspended()
@Controller('organizations/:orgId/orders/:orderId')
export class RefundsController {
  constructor(private readonly refunds: RefundsService) {}

  @Post('refunds/quote')
  @RequireRole(...ORDER_REFUND_ROLES)
  @HttpCode(200)
  @ZodResponse({ status: 200, type: RefundQuoteDto })
  quote(@Param('orderId') orderId: string, @Body() body: RefundSelectionDto): Promise<RefundQuote> {
    return this.refunds.quote(orderId, body);
  }

  @Post('refunds')
  @RequireRole(...ORDER_REFUND_ROLES)
  @ZodResponse({ status: 201, type: RefundDto })
  create(@Param('orderId') orderId: string, @Body() body: CreateRefundDto): Promise<Refund> {
    return this.refunds.request(orderId, body);
  }

  @Post('cancel')
  @RequireRole(...ORDER_REFUND_ROLES)
  @HttpCode(204)
  cancel(@Param('orderId') orderId: string, @Body() body: CancelOrderDto): Promise<void> {
    return this.refunds.cancel(orderId, body);
  }
}
