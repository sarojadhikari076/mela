import { Controller, Get, Header, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import {
  publicAvailabilitySchema,
  publicEventListSchema,
  publicEventSchema,
} from '@ticketpulse/contracts';
import type { PublicAvailability, PublicEvent, PublicEventList } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { PublicEventsService } from '../application/public-events.service.js';

class PublicEventDto extends createZodDto(publicEventSchema) {}
class PublicEventListDto extends createZodDto(publicEventListSchema) {}
class PublicAvailabilityDto extends createZodDto(publicAvailabilitySchema) {}

/** Doc 08: a few seconds at the CDN, so an on-sale rush doesn't reach the database for each view. */
const AVAILABILITY_CACHE = 'public, max-age=3';

@ApiTags('Public')
@ApiProblems('notFound')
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
