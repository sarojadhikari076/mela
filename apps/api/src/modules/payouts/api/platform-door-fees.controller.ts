import {
  doorFeePaymentSchema,
  doorFeesOwedListSchema,
  listDoorFeesOwedQuerySchema,
  recordDoorFeePaymentSchema,
  type DoorFeesOwed,
  type Page,
} from '@mela/contracts';
import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import type { z } from 'zod';

import { RequirePlatformRole } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { DoorFeesService } from '../application/door-fees.service.js';

class DoorFeesOwedListDto extends createZodDto(doorFeesOwedListSchema) {}
class ListDoorFeesOwedQueryDto extends createZodDto(listDoorFeesOwedQuerySchema) {}
class RecordDoorFeePaymentDto extends createZodDto(recordDoorFeePaymentSchema) {}
class DoorFeePaymentDto extends createZodDto(doorFeePaymentSchema) {}

const OK = 200;

/** Door fees owed to Mela (decision 470). Any member of staff reads; an admin records payment. */
@ApiTags('Platform')
@ApiCookieAuth()
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@RequirePlatformRole()
@Controller('platform/door-fees')
export class PlatformDoorFeesController {
  constructor(private readonly fees: DoorFeesService) {}

  @Get()
  @ZodResponse({ type: DoorFeesOwedListDto })
  owed(@Query() query: ListDoorFeesOwedQueryDto): Promise<Page<DoorFeesOwed>> {
    return this.fees.owed(query);
  }

  /** `id` is the organisation's. */
  @Post(':id/paid')
  @HttpCode(OK)
  @RequirePlatformRole('ADMIN')
  @ZodResponse({ status: OK, type: DoorFeePaymentDto })
  @ApiProblems('conflict')
  paid(
    @Param('id') id: string,
    @Body() body: RecordDoorFeePaymentDto,
  ): Promise<z.infer<typeof doorFeePaymentSchema>> {
    return this.fees.recordPayment(id, body);
  }
}
