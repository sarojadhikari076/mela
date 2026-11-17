import {
  addSaaitDatesSchema,
  isUuid,
  platformReasonSchema,
  saaitDatesAddedSchema,
  saaitYearQuerySchema,
  saaitYearSchema,
  type SaaitDatesAdded,
  type SaaitYear,
} from '@mela/contracts';
import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePlatformRole } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { PlatformSaaitService } from '../application/platform-saait.service.js';
import { PlatformTargetNotFoundError } from '../domain/platform-errors.js';

class SaaitYearDto extends createZodDto(saaitYearSchema) {}
class SaaitYearQueryDto extends createZodDto(saaitYearQuerySchema) {}
class AddSaaitDatesDto extends createZodDto(addSaaitDatesSchema) {}
class SaaitDatesAddedDto extends createZodDto(saaitDatesAddedSchema) {}
class SaaitReasonDto extends createZodDto(platformReasonSchema) {}

/**
 * The console's saait dates (decisions 665 and 676). Support reads them; only admins change them,
 * as with every console action (decision 270), and every change is in the platform log.
 */
@ApiTags('Platform')
@ApiCookieAuth()
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@RequirePlatformRole()
@Controller('platform/saait-dates')
export class PlatformSaaitController {
  constructor(private readonly saait: PlatformSaaitService) {}

  @Get()
  @ZodResponse({ type: SaaitYearDto })
  year(@Query() { year }: SaaitYearQueryDto): Promise<SaaitYear> {
    return this.saait.year(year);
  }

  @Post()
  @RequirePlatformRole('ADMIN')
  @HttpCode(200)
  @ApiProblems('unprocessable')
  @ZodResponse({ type: SaaitDatesAddedDto })
  add(@Body() dates: AddSaaitDatesDto): Promise<SaaitDatesAdded> {
    return this.saait.add(dates);
  }

  @Post(':id/remove')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('unprocessable')
  remove(@Param('id') id: string, @Body() { reason }: SaaitReasonDto): Promise<void> {
    if (!isUuid(id)) {
      throw new PlatformTargetNotFoundError();
    }

    return this.saait.remove(id, reason);
  }
}
