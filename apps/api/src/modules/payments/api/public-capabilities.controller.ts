import { publicCapabilitiesSchema, type PublicCapabilities } from '@mela/contracts';
import { Controller, Get, Header } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';

import { PublicCapabilitiesService } from '../application/public-capabilities.js';

class PublicCapabilitiesDto extends createZodDto(publicCapabilitiesSchema) {}

/** Five minutes at the CDN: it changes only when a deployment's keys do. */
const CAPABILITIES_CACHE = 'public, max-age=300';

@ApiTags('Public')
/** Read by the Next server for everyone at once, so counting by address would stop them all. */
@SkipThrottle()
@Controller('public/capabilities')
export class PublicCapabilitiesController {
  constructor(private readonly capabilities: PublicCapabilitiesService) {}

  @Get()
  @Public()
  @Header('Cache-Control', CAPABILITIES_CACHE)
  @ZodResponse({ type: PublicCapabilitiesDto })
  describe(): PublicCapabilities {
    return this.capabilities.describe();
  }
}
