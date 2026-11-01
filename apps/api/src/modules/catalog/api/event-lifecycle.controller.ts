import { Controller, Get, Headers, HttpCode, Param, Post } from '@nestjs/common';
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
  eventReadinessSchema,
  eventSchema,
  problemSchema,
} from '@ticketpulse/contracts';
import type { EventReadiness, EventView } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
import { EventLifecycleService } from '../application/event-lifecycle.service.js';

class EventReadinessDto extends createZodDto(eventReadinessSchema) {}
class LifecycleEventDto extends createZodDto(eventSchema) {}
class LifecycleProblemDto extends createZodDto(problemSchema) {}

const OK = 200;

@ApiTags('Events')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiUnauthorizedResponse({ type: LifecycleProblemDto.Output })
@ApiNotFoundResponse({ type: LifecycleProblemDto.Output })
@Controller('organizations/:orgId/events/:eventId')
export class EventLifecycleController {
  constructor(private readonly lifecycle: EventLifecycleService) {}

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
