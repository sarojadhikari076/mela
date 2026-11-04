import { Body, Controller, Get, Header, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  CHECKIN_ROLES,
  checkinSearchQuerySchema,
  checkinSearchSchema,
  checkinStatsSchema,
  createScanSchema,
  manifestQuerySchema,
  manifestSchema,
  scanResultSchema,
  syncResultSchema,
  syncScansSchema,
  type CheckinSearch,
  type CheckinStats,
  type Manifest,
  type SyncResult,
  type ScanResult,
} from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { AllowWhileSuspended, RequireRole } from '../../../core/authorization/policy.js';
import { CHECKIN_LIMIT } from '../../../core/rate-limit/rate-limit.module.js';
import { CheckinService } from '../application/checkin.service.js';
import { ManifestService } from '../application/manifest.service.js';

class CreateScanDto extends createZodDto(createScanSchema) {}
class ScanResultDto extends createZodDto(scanResultSchema) {}
class CheckinSearchQueryDto extends createZodDto(checkinSearchQuerySchema) {}
class CheckinSearchDto extends createZodDto(checkinSearchSchema) {}
class CheckinStatsDto extends createZodDto(checkinStatsSchema) {}
class ManifestQueryDto extends createZodDto(manifestQuerySchema) {}
class ManifestDto extends createZodDto(manifestSchema) {}
class SyncScansDto extends createZodDto(syncScansSchema) {}
class SyncResultDto extends createZodDto(syncResultSchema) {}

@ApiTags('Check-in')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@Throttle(CHECKIN_LIMIT)
// Buyers' money and paid entry don't wait on a suspension. Decision 272.
@AllowWhileSuspended()
@Controller('organizations/:orgId/events/:eventId/checkin')
export class CheckinController {
  constructor(
    private readonly checkin: CheckinService,
    private readonly manifests: ManifestService,
  ) {}

  /** Names and door codes, so nothing in between may keep a copy. */
  @Get('manifest')
  @RequireRole(...CHECKIN_ROLES)
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: ManifestDto })
  manifest(@Param('eventId') eventId: string, @Query() query: ManifestQueryDto): Promise<Manifest> {
    return this.manifests.manifest(eventId, query);
  }

  @Post('sync')
  @RequireRole(...CHECKIN_ROLES)
  @HttpCode(200)
  @ZodResponse({ type: SyncResultDto })
  sync(@Param('eventId') eventId: string, @Body() body: SyncScansDto): Promise<SyncResult> {
    return this.checkin.sync(eventId, body);
  }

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
