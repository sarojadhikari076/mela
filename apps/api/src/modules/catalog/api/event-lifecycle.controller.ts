import { Body, Controller, Delete, Get, Headers, HttpCode, Param, Post } from '@nestjs/common';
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
  eventDuplicateSchema,
  eventReadinessSchema,
  eventScheduleSchema,
  eventSchema,
  problemSchema,
} from '@ticketpulse/contracts';
import type { EventReadiness, EventView } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
import { EventDuplicationService } from '../application/event-duplication.service.js';
import { EventLifecycleService } from '../application/event-lifecycle.service.js';

class EventDuplicateDto extends createZodDto(eventDuplicateSchema) {}
class EventReadinessDto extends createZodDto(eventReadinessSchema) {}
class LifecycleEventDto extends createZodDto(eventSchema) {}
class EventScheduleDto extends createZodDto(eventScheduleSchema) {}
class LifecycleProblemDto extends createZodDto(problemSchema) {}

const OK = 200;

@ApiTags('Events')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiUnauthorizedResponse({ type: LifecycleProblemDto.Output })
@ApiNotFoundResponse({ type: LifecycleProblemDto.Output })
@Controller('organizations/:orgId/events/:eventId')
export class EventLifecycleController {
  constructor(
    private readonly lifecycle: EventLifecycleService,
    private readonly duplication: EventDuplicationService,
  ) {}

  @Post('duplicate')
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ZodResponse({ status: 201, type: LifecycleEventDto })
  @ApiForbiddenResponse({ type: LifecycleProblemDto.Output })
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
  @ZodResponse({ status: OK, type: LifecycleEventDto })
  @ApiForbiddenResponse({ type: LifecycleProblemDto.Output })
  @ApiConflictResponse({ type: LifecycleProblemDto.Output })
  @ApiResponse({ status: 428, type: LifecycleProblemDto.Output })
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
  @ZodResponse({ status: OK, type: LifecycleEventDto })
  @ApiForbiddenResponse({ type: LifecycleProblemDto.Output })
  @ApiConflictResponse({ type: LifecycleProblemDto.Output })
  @ApiResponse({ status: 422, type: LifecycleProblemDto.Output })
  @ApiResponse({ status: 428, type: LifecycleProblemDto.Output })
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
  @ZodResponse({ status: OK, type: LifecycleEventDto })
  @ApiForbiddenResponse({ type: LifecycleProblemDto.Output })
  @ApiConflictResponse({ type: LifecycleProblemDto.Output })
  @ApiResponse({ status: 428, type: LifecycleProblemDto.Output })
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
  @ZodResponse({ status: OK, type: LifecycleEventDto })
  @ApiForbiddenResponse({ type: LifecycleProblemDto.Output })
  @ApiConflictResponse({ type: LifecycleProblemDto.Output })
  @ApiResponse({ status: 428, type: LifecycleProblemDto.Output })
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
  @ZodResponse({ status: OK, type: LifecycleEventDto })
  @ApiForbiddenResponse({ type: LifecycleProblemDto.Output })
  @ApiConflictResponse({ type: LifecycleProblemDto.Output })
  @ApiResponse({ status: 428, type: LifecycleProblemDto.Output })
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
  @ZodResponse({ status: OK, type: LifecycleEventDto })
  @ApiForbiddenResponse({ type: LifecycleProblemDto.Output })
  @ApiConflictResponse({ type: LifecycleProblemDto.Output })
  @ApiResponse({ status: 428, type: LifecycleProblemDto.Output })
  archive(
    @Param('eventId') eventId: string,
    @Headers('if-match') ifMatch: string | undefined,
  ): Promise<EventView> {
    return this.lifecycle.apply(eventId, 'ARCHIVE', ifMatch);
  }
}
