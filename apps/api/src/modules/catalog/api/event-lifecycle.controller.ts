import { Body, Controller, Delete, Get, Headers, HttpCode, Param, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiHeader, ApiParam, ApiTags } from '@nestjs/swagger';
import {
  EVENT_EDITOR_ROLES,
  eventDuplicateSchema,
  eventReadinessSchema,
  eventScheduleSchema,
} from '@ticketpulse/contracts';
import type { EventReadiness, EventView } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { EventDto } from '../../events/index.js';
import { EventDuplicationService } from '../application/event-duplication.service.js';
import { EventLifecycleService } from '../application/event-lifecycle.service.js';

class EventDuplicateDto extends createZodDto(eventDuplicateSchema) {}
class EventReadinessDto extends createZodDto(eventReadinessSchema) {}
class EventScheduleDto extends createZodDto(eventScheduleSchema) {}

const OK = 200;

@ApiTags('Events')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'notFound')
@Controller('organizations/:orgId/events/:eventId')
export class EventLifecycleController {
  constructor(
    private readonly lifecycle: EventLifecycleService,
    private readonly duplication: EventDuplicationService,
  ) {}

  @Post('duplicate')
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ZodResponse({ status: 201, type: EventDto })
  @ApiProblems('forbidden')
  duplicate(
    @Param('eventId') eventId: string,
    @Body() body: EventDuplicateDto,
  ): Promise<EventView> {
    return this.duplication.duplicate(eventId, body);
  }

  @Get('readiness')
  @RequireRole()
  @ZodResponse({ type: EventReadinessDto })
  readiness(@Param('eventId') eventId: string): Promise<EventReadiness> {
    return this.lifecycle.readiness(eventId);
  }

  @Post('publish')
  @HttpCode(OK)
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ApiHeader({ name: 'If-Match', required: true, description: 'The version being acted on' })
  @ZodResponse({ status: OK, type: EventDto })
  @ApiProblems('forbidden', 'conflict', 'preconditionRequired')
  publish(
    @Param('eventId') eventId: string,
    @Headers('if-match') ifMatch: string | undefined,
  ): Promise<EventView> {
    return this.lifecycle.apply(eventId, 'PUBLISH', ifMatch);
  }

  @Post('publish-schedule')
  @HttpCode(OK)
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ApiHeader({ name: 'If-Match', required: true, description: 'The version being acted on' })
  @ZodResponse({ status: OK, type: EventDto })
  @ApiProblems('forbidden', 'conflict', 'unprocessable', 'preconditionRequired')
  schedule(
    @Param('eventId') eventId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() body: EventScheduleDto,
  ): Promise<EventView> {
    return this.lifecycle.schedule(eventId, body, ifMatch);
  }

  @Delete('publish-schedule')
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ApiHeader({ name: 'If-Match', required: true, description: 'The version being acted on' })
  @ZodResponse({ status: OK, type: EventDto })
  @ApiProblems('forbidden', 'conflict', 'preconditionRequired')
  clearSchedule(
    @Param('eventId') eventId: string,
    @Headers('if-match') ifMatch: string | undefined,
  ): Promise<EventView> {
    return this.lifecycle.clearSchedule(eventId, ifMatch);
  }

  @Post('unpublish')
  @HttpCode(OK)
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ApiHeader({ name: 'If-Match', required: true, description: 'The version being acted on' })
  @ZodResponse({ status: OK, type: EventDto })
  @ApiProblems('forbidden', 'conflict', 'preconditionRequired')
  unpublish(
    @Param('eventId') eventId: string,
    @Headers('if-match') ifMatch: string | undefined,
  ): Promise<EventView> {
    return this.lifecycle.apply(eventId, 'UNPUBLISH', ifMatch);
  }

  @Post('cancel')
  @HttpCode(OK)
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ApiHeader({ name: 'If-Match', required: true, description: 'The version being acted on' })
  @ZodResponse({ status: OK, type: EventDto })
  @ApiProblems('forbidden', 'conflict', 'preconditionRequired')
  cancel(
    @Param('eventId') eventId: string,
    @Headers('if-match') ifMatch: string | undefined,
  ): Promise<EventView> {
    return this.lifecycle.apply(eventId, 'CANCEL', ifMatch);
  }

  @Post('archive')
  @HttpCode(OK)
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ApiHeader({ name: 'If-Match', required: true, description: 'The version being acted on' })
  @ZodResponse({ status: OK, type: EventDto })
  @ApiProblems('forbidden', 'conflict', 'preconditionRequired')
  archive(
    @Param('eventId') eventId: string,
    @Headers('if-match') ifMatch: string | undefined,
  ): Promise<EventView> {
    return this.lifecycle.apply(eventId, 'ARCHIVE', ifMatch);
  }
}
