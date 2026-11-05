import { Controller, Get, Header, Param } from '@nestjs/common';
import { ApiNotFoundResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import {
  problemSchema,
  publicAvailabilitySchema,
  publicEventListSchema,
  publicEventSchema,
} from '@ticketpulse/contracts';
import type { PublicAvailability, PublicEvent, PublicEventList } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '../../../core/authorization/policy.js';
import { PublicEventsService } from '../application/public-events.service.js';

class PublicEventDto extends createZodDto(publicEventSchema) {}
class PublicEventListDto extends createZodDto(publicEventListSchema) {}
class PublicAvailabilityDto extends createZodDto(publicAvailabilitySchema) {}
class PublicProblemDto extends createZodDto(problemSchema) {}

/** Doc 08: a few seconds at the CDN, so an on-sale rush doesn't reach the database for each view. */
const AVAILABILITY_CACHE = 'public, max-age=3';

@ApiTags('Public')
@ApiNotFoundResponse({ type: PublicProblemDto.Output })
/** Read by the Next server for everyone at once, so counting by address would stop them all. */
@SkipThrottle()
@Controller('public/events')
export class PublicEventsController {
  constructor(private readonly events: PublicEventsService) {}

  @Get()
  @Public()
  @ZodResponse({ type: PublicEventListDto })
  list(): Promise<PublicEventList> {
    return this.events.listUpcoming();
  }

  @Get(':slug')
  @Public()
  @ZodResponse({ type: PublicEventDto })
  find(@Param('slug') slug: string): Promise<PublicEvent> {
    return this.events.find(slug);
  }

  @Get(':slug/availability')
  @Public()
  @Header('Cache-Control', AVAILABILITY_CACHE)
  @ZodResponse({ type: PublicAvailabilityDto })
  availability(@Param('slug') slug: string): Promise<PublicAvailability> {
    return this.events.availability(slug);
  }
}
