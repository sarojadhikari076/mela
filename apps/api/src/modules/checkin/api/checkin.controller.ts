import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  CHECKIN_ROLES,
  checkinSearchQuerySchema,
  checkinSearchSchema,
  checkinStatsSchema,
  createScanSchema,
  scanResultSchema,
  type CheckinSearch,
  type CheckinStats,
  type ScanResult,
} from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
import { CHECKIN_LIMIT } from '../../../core/rate-limit/rate-limit.module.js';
import { CheckinService } from '../application/checkin.service.js';

class CreateScanDto extends createZodDto(createScanSchema) {}
class ScanResultDto extends createZodDto(scanResultSchema) {}
class CheckinSearchQueryDto extends createZodDto(checkinSearchQuerySchema) {}
class CheckinSearchDto extends createZodDto(checkinSearchSchema) {}
class CheckinStatsDto extends createZodDto(checkinStatsSchema) {}

@ApiTags('Check-in')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@Throttle(CHECKIN_LIMIT)
@Controller('organizations/:orgId/events/:eventId/checkin')
export class CheckinController {
  constructor(private readonly checkin: CheckinService) {}

  /** A turned-away ticket is a normal answer, so every scan of something readable is a 200. */
  @Post('scans')
  @RequireRole(...CHECKIN_ROLES)
  @HttpCode(200)
  @ZodResponse({ type: ScanResultDto })
  scan(@Param('eventId') eventId: string, @Body() body: CreateScanDto): Promise<ScanResult> {
    return this.checkin.scan(eventId, body);
  }

  @Get('search')
  @RequireRole(...CHECKIN_ROLES)
  @ZodResponse({ type: CheckinSearchDto })
  search(
    @Param('eventId') eventId: string,
    @Query() { q }: CheckinSearchQueryDto,
  ): Promise<CheckinSearch> {
    return this.checkin.search(eventId, q);
  }

  @Get('stats')
  @RequireRole(...CHECKIN_ROLES)
  @ZodResponse({ type: CheckinStatsDto })
  stats(@Param('eventId') eventId: string): Promise<CheckinStats> {
    return this.checkin.stats(eventId);
  }

  /** For a mistaken tap. The scan stays on record, marked as undone. */
  @Post('tickets/:ticketId/undo')
  @RequireRole(...CHECKIN_ROLES)
  @HttpCode(204)
  undo(@Param('eventId') eventId: string, @Param('ticketId') ticketId: string): Promise<void> {
    return this.checkin.undo(eventId, ticketId);
  }
}
