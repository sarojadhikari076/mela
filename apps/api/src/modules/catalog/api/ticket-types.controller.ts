import { Body, Controller, Get, Headers, Param, Patch, Post } from '@nestjs/common';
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
  problemSchema,
  ticketTypeInputSchema,
  ticketTypeListSchema,
  ticketTypeSchema,
} from '@ticketpulse/contracts';
import type { TicketTypeList, TicketTypeView } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
import { TicketTypesService } from '../application/ticket-types.service.js';

class TicketTypeInputDto extends createZodDto(ticketTypeInputSchema) {}
class TicketTypeDto extends createZodDto(ticketTypeSchema) {}
class TicketTypeListDto extends createZodDto(ticketTypeListSchema) {}
class TicketTypeProblemDto extends createZodDto(problemSchema) {}

@ApiTags('Catalog')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiUnauthorizedResponse({ type: TicketTypeProblemDto.Output })
@ApiNotFoundResponse({ type: TicketTypeProblemDto.Output })
@Controller('organizations/:orgId/events/:eventId/ticket-types')
export class TicketTypesController {
  constructor(private readonly ticketTypes: TicketTypesService) {}

  @Get()
  @RequireRole()
  @ZodResponse({ type: TicketTypeListDto })
  list(@Param('eventId') eventId: string): Promise<TicketTypeList> {
    return this.ticketTypes.list(eventId);
  }

  @Post()
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ZodResponse({ status: 201, type: TicketTypeDto })
  @ApiForbiddenResponse({ type: TicketTypeProblemDto.Output })
  create(
    @Param('eventId') eventId: string,
    @Body() body: TicketTypeInputDto,
  ): Promise<TicketTypeView> {
    return this.ticketTypes.create(eventId, body);
  }

  @Patch(':ticketTypeId')
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ApiHeader({ name: 'If-Match', required: true, description: 'The version being edited' })
  @ZodResponse({ type: TicketTypeDto })
  @ApiForbiddenResponse({ type: TicketTypeProblemDto.Output })
  @ApiConflictResponse({ type: TicketTypeProblemDto.Output })
  @ApiResponse({ status: 428, type: TicketTypeProblemDto.Output })
  update(
    @Param('eventId') eventId: string,
    @Param('ticketTypeId') ticketTypeId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() body: TicketTypeInputDto,
  ): Promise<TicketTypeView> {
    return this.ticketTypes.update(eventId, ticketTypeId, ifMatch, body);
  }
}
