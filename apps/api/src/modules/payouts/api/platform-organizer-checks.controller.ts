import {
  decideOrganizerCheckSchema,
  listOrganizerChecksQuerySchema,
  organizerCheckListSchema,
  revealedAccountSchema,
  staffOrganizerCheckSchema,
  type OrganizerCheckList,
  type RevealedAccount,
  type StaffOrganizerCheck,
} from '@mela/contracts';
import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePlatformRole } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { OrganizerCheckReview } from '../application/organizer-check-review.service.js';

class OrganizerCheckListDto extends createZodDto(organizerCheckListSchema) {}
class ListOrganizerChecksQueryDto extends createZodDto(listOrganizerChecksQuerySchema) {}
class StaffOrganizerCheckDto extends createZodDto(staffOrganizerCheckSchema) {}
class DecideOrganizerCheckDto extends createZodDto(decideOrganizerCheckSchema) {}
class RevealedAccountDto extends createZodDto(revealedAccountSchema) {}

const OK = 200;

/**
 * The console's queue of identity checks (decision 464). Any member of staff reads it; only an
 * admin opens an account number or decides, as with every other platform write (decision 270).
 */
@ApiTags('Platform')
@ApiCookieAuth()
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@RequirePlatformRole()
@Controller('platform/organizer-checks')
export class PlatformOrganizerChecksController {
  constructor(private readonly review: OrganizerCheckReview) {}

  @Get()
  @ZodResponse({ type: OrganizerCheckListDto })
  list(@Query() query: ListOrganizerChecksQueryDto): Promise<OrganizerCheckList> {
    return this.review.list(query);
  }

  @Get(':id')
  @ZodResponse({ type: StaffOrganizerCheckDto })
  detail(@Param('id') organizationId: string): Promise<StaffOrganizerCheck> {
    return this.review.detail(organizationId);
  }

  @Post(':id/reveal-account')
  @HttpCode(OK)
  @RequirePlatformRole('ADMIN')
  @ZodResponse({ status: OK, type: RevealedAccountDto })
  reveal(@Param('id') organizationId: string): Promise<RevealedAccount> {
    return this.review.reveal(organizationId);
  }

  @Post(':id/decision')
  @HttpCode(OK)
  @RequirePlatformRole('ADMIN')
  @ZodResponse({ status: OK, type: StaffOrganizerCheckDto })
  @ApiProblems('conflict', 'unprocessable')
  decide(
    @Param('id') organizationId: string,
    @Body() body: DecideOrganizerCheckDto,
  ): Promise<StaffOrganizerCheck> {
    return this.review.decide(organizationId, body);
  }
}
