import {
  listRefundsByHandQuerySchema,
  markRefundFailedSchema,
  markRefundSentSchema,
  refundByHandListSchema,
  refundByHandSchema,
  type RefundByHand,
  type RefundByHandList,
} from '@mela/contracts';
import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePlatformRole } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { RefundsByHand } from '../application/refunds-by-hand.service.js';

class ListRefundsByHandQueryDto extends createZodDto(listRefundsByHandQuerySchema) {}
class RefundByHandListDto extends createZodDto(refundByHandListSchema) {}
class RefundByHandDto extends createZodDto(refundByHandSchema) {}
class MarkRefundSentDto extends createZodDto(markRefundSentSchema) {}
class MarkRefundFailedDto extends createZodDto(markRefundFailedSchema) {}

const OK = 200;

/**
 * The console's refunds sent by hand (decision 465). Any member of staff reads the queue; only an
 * admin says one was sent, or couldn't be, as with every platform write (decision 270).
 */
@ApiTags('Platform')
@ApiCookieAuth()
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@RequirePlatformRole()
@Controller('platform/refunds')
export class PlatformRefundsController {
  constructor(private readonly refunds: RefundsByHand) {}

  @Get()
  @ZodResponse({ type: RefundByHandListDto })
  list(@Query() query: ListRefundsByHandQueryDto): Promise<RefundByHandList> {
    return this.refunds.list(query);
  }

  @Post(':id/sent')
  @HttpCode(OK)
  @RequirePlatformRole('ADMIN')
  @ZodResponse({ status: OK, type: RefundByHandDto })
  @ApiProblems('conflict')
  sent(@Param('id') id: string, @Body() body: MarkRefundSentDto): Promise<RefundByHand> {
    return this.refunds.markSent(id, body);
  }

  @Post(':id/failed')
  @HttpCode(OK)
  @RequirePlatformRole('ADMIN')
  @ZodResponse({ status: OK, type: RefundByHandDto })
  @ApiProblems('conflict')
  failed(@Param('id') id: string, @Body() body: MarkRefundFailedDto): Promise<RefundByHand> {
    return this.refunds.markFailed(id, body);
  }
}
