import {
  bankPayoutListSchema,
  bankPayoutSchema,
  listPayoutsQuerySchema,
  requestPayoutSchema,
  type BankPayout,
  type BankPayoutList,
} from '@mela/contracts';
import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireAbility } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { PayoutsService } from '../application/payouts.service.js';

class BankPayoutDto extends createZodDto(bankPayoutSchema) {}
class BankPayoutListDto extends createZodDto(bankPayoutListSchema) {}
class ListPayoutsQueryDto extends createZodDto(listPayoutsQuerySchema) {}
class RequestPayoutDto extends createZodDto(requestPayoutSchema) {}

const OK = 200;

/**
 * Payouts to the organiser's bank account (decision 466). The owner asks for one, as doc 03 keeps
 * payouts with the owner; admins and finance see them.
 */
@ApiTags('Payouts')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@Controller('organizations/:orgId/payouts')
export class PayoutsController {
  constructor(private readonly payouts: PayoutsService) {}

  @Get()
  @RequireAbility('read', 'PayoutAccount')
  @ZodResponse({ type: BankPayoutListDto })
  list(@Query() query: ListPayoutsQueryDto): Promise<BankPayoutList> {
    return this.payouts.list(query);
  }

  @Post()
  @RequireAbility('write', 'PayoutAccount')
  @ZodResponse({ status: 201, type: BankPayoutDto })
  @ApiProblems('conflict', 'unprocessable')
  request(@Body() body: RequestPayoutDto): Promise<BankPayout> {
    return this.payouts.request(body);
  }

  @Post(':payoutId/cancel')
  @HttpCode(OK)
  @RequireAbility('write', 'PayoutAccount')
  @ZodResponse({ status: OK, type: BankPayoutDto })
  @ApiProblems('notFound', 'conflict')
  cancel(@Param('payoutId') payoutId: string): Promise<BankPayout> {
    return this.payouts.cancel(payoutId);
  }
}
