import { Body, Controller, Get, Headers, Param, Patch, Post, Query } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  EVENT_EDITOR_ROLES,
  eventInputSchema,
  eventListSchema,
  eventSchema,
  listEventsQuerySchema,
  problemSchema,
} from '@ticketpulse/contracts';
import type { EventList, EventView } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
import { EventsService } from '../application/events.service.js';

class EventInputDto extends createZodDto(eventInputSchema) {}
class EventDto extends createZodDto(eventSchema) {}
class EventListDto extends createZodDto(eventListSchema) {}
class ListEventsQueryDto extends createZodDto(listEventsQuerySchema) {}
class EventProblemDto extends createZodDto(problemSchema) {}

@ApiTags('Events')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiUnauthorizedResponse({ type: EventProblemDto.Output })
@ApiNotFoundResponse({ type: EventProblemDto.Output })
@Controller('organizations/:orgId/events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  @RequireRole()
  @ZodResponse({ type: EventListDto })
  list(@Query() query: ListEventsQueryDto): Promise<EventList> {
    return this.events.list(query);
  }

  @Post()
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ZodResponse({ status: 201, type: EventDto })
  @ApiForbiddenResponse({ type: EventProblemDto.Output })
  create(@Body() body: EventInputDto): Promise<EventView> {
    return this.events.create(body);
  }

  @Get(':eventId')
  @RequireRole()
  @ZodResponse({ type: EventDto })
  find(@Param('eventId') eventId: string): Promise<EventView> {
    return this.events.find(eventId);
  }

  @Patch(':eventId')
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ApiHeader({ name: 'If-Match', required: true, description: 'The version being edited' })
  @ZodResponse({ type: EventDto })
  @ApiForbiddenResponse({ type: EventProblemDto.Output })
  @ApiConflictResponse({ type: EventProblemDto.Output })
  @ApiResponse({ status: 428, type: EventProblemDto.Output })
  update(
    @Param('eventId') eventId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() body: EventInputDto,
  ): Promise<EventView> {
    return this.events.update(eventId, ifMatch, body);
  }
}
