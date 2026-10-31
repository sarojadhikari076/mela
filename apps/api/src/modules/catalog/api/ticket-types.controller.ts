import { Body, Controller, Get, Headers, HttpCode, Param, Patch, Post } from '@nestjs/common';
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
  ticketBoardOrderSchema,
  ticketMoveSchema,
  ticketStatusInputSchema,
  ticketTypeInputSchema,
  ticketTypeListSchema,
  ticketTypeSchema,
} from '@ticketpulse/contracts';
import type { TicketBoardOrder, TicketTypeList, TicketTypeView } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
import { TicketTypesService } from '../application/ticket-types.service.js';

class TicketTypeInputDto extends createZodDto(ticketTypeInputSchema) {}
class TicketTypeDto extends createZodDto(ticketTypeSchema) {}
class TicketTypeListDto extends createZodDto(ticketTypeListSchema) {}
class TicketMoveDto extends createZodDto(ticketMoveSchema) {}
class TicketBoardOrderDto extends createZodDto(ticketBoardOrderSchema) {}
class TicketStatusInputDto extends createZodDto(ticketStatusInputSchema) {}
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

  @Post(':ticketTypeId/move')
  @HttpCode(200)
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ZodResponse({ type: TicketBoardOrderDto })
  @ApiForbiddenResponse({ type: TicketTypeProblemDto.Output })
  move(
    @Param('eventId') eventId: string,
    @Param('ticketTypeId') ticketTypeId: string,
    @Body() body: TicketMoveDto,
  ): Promise<TicketBoardOrder> {
    return this.ticketTypes.move(eventId, ticketTypeId, body);
  }

  @Post(':ticketTypeId/status')
  @HttpCode(200)
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ZodResponse({ type: TicketTypeDto })
  @ApiForbiddenResponse({ type: TicketTypeProblemDto.Output })
  setStatus(
    @Param('eventId') eventId: string,
    @Param('ticketTypeId') ticketTypeId: string,
    @Body() { status }: TicketStatusInputDto,
  ): Promise<TicketTypeView> {
    return this.ticketTypes.setStatus(eventId, ticketTypeId, status);
  }

  @Post(':ticketTypeId/duplicate')
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ZodResponse({ status: 201, type: TicketTypeDto })
  @ApiForbiddenResponse({ type: TicketTypeProblemDto.Output })
  duplicate(
    @Param('eventId') eventId: string,
    @Param('ticketTypeId') ticketTypeId: string,
  ): Promise<TicketTypeView> {
    return this.ticketTypes.duplicate(eventId, ticketTypeId);
  }
}
