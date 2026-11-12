import {
  exportPayoutsSchema,
  listPlatformPayoutsQuerySchema,
  markPayoutFailedSchema,
  markPayoutPaidSchema,
  platformPayoutListSchema,
  platformPayoutSchema,
  type PlatformPayout,
  type PlatformPayoutList,
} from '@mela/contracts';
import { Body, Controller, Get, Header, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePlatformRole } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { PayoutsReview } from '../application/payouts-review.service.js';

class ListPlatformPayoutsQueryDto extends createZodDto(listPlatformPayoutsQuerySchema) {}
class PlatformPayoutListDto extends createZodDto(platformPayoutListSchema) {}
class PlatformPayoutDto extends createZodDto(platformPayoutSchema) {}
class MarkPayoutPaidDto extends createZodDto(markPayoutPaidSchema) {}
class MarkPayoutFailedDto extends createZodDto(markPayoutFailedSchema) {}
class ExportPayoutsDto extends createZodDto(exportPayoutsSchema) {}

const OK = 200;

/**
 * The console's payouts (decision 466). Any member of staff reads the queue; only an admin
 * approves, sends, or says how one went, as with every platform write (decision 270).
 */
@ApiTags('Platform')
@ApiCookieAuth()
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@RequirePlatformRole()
@Controller('platform/payouts')
export class PlatformPayoutsController {
  constructor(private readonly review: PayoutsReview) {}

  @Get()
  @ZodResponse({ type: PlatformPayoutListDto })
  list(@Query() query: ListPlatformPayoutsQueryDto): Promise<PlatformPayoutList> {
    return this.review.list(query);
  }

  @Post(':id/approve')
  @HttpCode(OK)
  @RequirePlatformRole('ADMIN')
  @ZodResponse({ status: OK, type: PlatformPayoutDto })
  @ApiProblems('conflict')
  approve(@Param('id') id: string): Promise<PlatformPayout> {
    return this.review.approve(id);
  }

  /** The bank's bulk transfer file. The payouts in it are marked sent. */
  @Post('export')
  @HttpCode(OK)
  @RequirePlatformRole('ADMIN')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  @ApiProblems('conflict')
  export(@Body() body: ExportPayoutsDto): Promise<string> {
    return this.review.exportBankFile(body);
  }

  @Post(':id/paid')
  @HttpCode(OK)
  @RequirePlatformRole('ADMIN')
  @ZodResponse({ status: OK, type: PlatformPayoutDto })
  @ApiProblems('conflict')
  paid(@Param('id') id: string, @Body() body: MarkPayoutPaidDto): Promise<PlatformPayout> {
    return this.review.markPaid(id, body);
  }

  @Post(':id/failed')
  @HttpCode(OK)
  @RequirePlatformRole('ADMIN')
  @ZodResponse({ status: OK, type: PlatformPayoutDto })
  @ApiProblems('conflict')
  failed(@Param('id') id: string, @Body() body: MarkPayoutFailedDto): Promise<PlatformPayout> {
    return this.review.markFailed(id, body);
  }

  @Post(':id/cancel')
  @HttpCode(OK)
  @RequirePlatformRole('ADMIN')
  @ZodResponse({ status: OK, type: PlatformPayoutDto })
  @ApiProblems('conflict')
  cancel(@Param('id') id: string, @Body() body: MarkPayoutFailedDto): Promise<PlatformPayout> {
    return this.review.cancel(id, body);
  }
}
