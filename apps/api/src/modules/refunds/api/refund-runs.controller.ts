import { Controller, Get, Header, HttpCode, Param, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiParam, ApiProduces, ApiTags } from '@nestjs/swagger';
import { ORDER_REFUND_ROLES, refundRunSchema, type RefundRun } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { AllowWhileSuspended, RequireRole } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { RefundRunsService } from '../application/refund-runs.service.js';

class RefundRunDto extends createZodDto(refundRunSchema) {}

@ApiTags('Orders')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'forbidden', 'notFound')
// Buyers' money and paid entry don't wait on a suspension. Decision 272.
@AllowWhileSuspended()
@Controller('organizations/:orgId/events/:eventId/refund-run')
export class RefundRunsController {
  constructor(private readonly runs: RefundRunsService) {}

  @Get()
  @RequireRole(...ORDER_REFUND_ROLES)
  @ZodResponse({ type: RefundRunDto })
  view(@Param('eventId') eventId: string): Promise<RefundRun> {
    return this.runs.view(eventId);
  }

  @Post()
  @RequireRole(...ORDER_REFUND_ROLES)
  @HttpCode(202)
  @ZodResponse({ status: 202, type: RefundRunDto })
  start(@Param('eventId') eventId: string): Promise<RefundRun> {
    return this.runs.start(eventId);
  }

  @Post('retry')
  @RequireRole(...ORDER_REFUND_ROLES)
  @HttpCode(202)
  @ZodResponse({ status: 202, type: RefundRunDto })
  retry(@Param('eventId') eventId: string): Promise<RefundRun> {
    return this.runs.retry(eventId);
  }

  @Get('report')
  @RequireRole(...ORDER_REFUND_ROLES)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  report(@Param('eventId') eventId: string): Promise<string> {
    return this.runs.report(eventId);
  }
}
