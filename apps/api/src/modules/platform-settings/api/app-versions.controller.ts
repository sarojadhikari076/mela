import { appVersionsAnswerSchema, type AppVersionsAnswer } from '@mela/contracts';
import { Controller, Get, Header } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';

import { PlatformSettings } from '../application/platform-settings.js';

class AppVersionsAnswerDto extends createZodDto(appVersionsAnswerSchema) {}

/** A minute at the edge: the apps ask on every start, and staff change it rarely. */
const VERSIONS_CACHE = 'public, max-age=60';

/**
 * The oldest version of each native app the API still serves (decision 975). Below it an app asks
 * to be updated and does nothing else, so an answer it would misread never reaches it.
 */
@ApiTags('Public')
/** Asked by every app as it starts, from whatever network a phone is on. */
@SkipThrottle()
@Controller('app-versions')
export class AppVersionsController {
  constructor(private readonly settings: PlatformSettings) {}

  @Get()
  @Public()
  @Header('Cache-Control', VERSIONS_CACHE)
  @ZodResponse({ type: AppVersionsAnswerDto })
  async describe(): Promise<AppVersionsAnswer> {
    return { minimum: await this.settings.get('apps.minimumVersions') };
  }
}
