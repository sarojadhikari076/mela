import { refundRunSchema, type RefundRun } from '@mela/contracts';
import { Controller, Get, Header, HttpCode, Param, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiParam, ApiProduces, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { AllowWhileSuspended, KeptFromStaff, RequireAbility } from '#core/authorization/policy.js';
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
  @RequireAbility('refund', 'Order')
  @ZodResponse({ type: RefundRunDto })
  view(@Param('eventId') eventId: string): Promise<RefundRun> {
    return this.runs.view(eventId);
  }

  @Post()
  @RequireAbility('refund', 'Order')
  @HttpCode(202)
  @ZodResponse({ status: 202, type: RefundRunDto })
  start(@Param('eventId') eventId: string): Promise<RefundRun> {
    return this.runs.start(eventId);
  }

  @Post('retry')
  @RequireAbility('refund', 'Order')
  @HttpCode(202)
  @ZodResponse({ status: 202, type: RefundRunDto })
  retry(@Param('eventId') eventId: string): Promise<RefundRun> {
    return this.runs.retry(eventId);
  }

  @Get('report')
  @KeptFromStaff()
  @RequireAbility('refund', 'Order')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  report(@Param('eventId') eventId: string): Promise<string> {
    return this.runs.report(eventId);
  }
}
