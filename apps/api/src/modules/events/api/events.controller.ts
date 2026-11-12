import { eventInputSchema, eventListSchema, listEventsQuerySchema } from '@mela/contracts';
import type { EventList, EventView } from '@mela/contracts';
import { Body, Controller, Get, Headers, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiHeader, ApiParam, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { AcceptsEventSlug, RequireAbility } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { EventCreation } from '../application/event-creation.service.js';
import { EventsService } from '../application/events.service.js';

import { EventDto } from './event.dto.js';

class EventInputDto extends createZodDto(eventInputSchema) {}
class EventListDto extends createZodDto(eventListSchema) {}
class ListEventsQueryDto extends createZodDto(listEventsQuerySchema) {}

@ApiTags('Events')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'notFound')
@Controller('organizations/:orgId/events')
export class EventsController {
  constructor(
    private readonly events: EventsService,
    private readonly creation: EventCreation,
  ) {}

  @Get()
  @RequireAbility('read', 'Event')
  @ZodResponse({ type: EventListDto })
  list(@Query() query: ListEventsQueryDto): Promise<EventList> {
    return this.events.list(query);
  }

  @Post()
  @RequireAbility('write', 'Event')
  @ZodResponse({ status: 201, type: EventDto })
  @ApiProblems('forbidden')
  create(@Body() body: EventInputDto): Promise<EventView> {
    return this.creation.create(body);
  }

  @Get(':eventId')
  @RequireAbility('read', 'Event')
  @AcceptsEventSlug()
  @ZodResponse({ type: EventDto })
  find(@Param('eventId') eventId: string): Promise<EventView> {
    return this.events.find(eventId, true);
  }

  @Patch(':eventId')
  @RequireAbility('write', 'Event')
  @ApiHeader({ name: 'If-Match', required: true, description: 'The version being edited' })
  @ZodResponse({ type: EventDto })
  @ApiProblems('forbidden', 'conflict', 'preconditionRequired')
  update(
    @Param('eventId') eventId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() body: EventInputDto,
  ): Promise<EventView> {
    return this.events.update(eventId, ifMatch, body);
  }
}
