import { Body, Controller, Get, Headers, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiHeader, ApiParam, ApiTags } from '@nestjs/swagger';
import {
  EVENT_EDITOR_ROLES,
  ticketBoardOrderSchema,
  ticketMoveSchema,
  ticketStatusInputSchema,
  ticketTypeInputSchema,
  ticketTypeListSchema,
  ticketTypeSchema,
} from '@ticketpulse/contracts';
import type { TicketBoardOrder, TicketTypeList, TicketTypeView } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { TicketTypesService } from '../application/ticket-types.service.js';

class TicketTypeInputDto extends createZodDto(ticketTypeInputSchema) {}
class TicketTypeDto extends createZodDto(ticketTypeSchema) {}
class TicketTypeListDto extends createZodDto(ticketTypeListSchema) {}
class TicketMoveDto extends createZodDto(ticketMoveSchema) {}
class TicketBoardOrderDto extends createZodDto(ticketBoardOrderSchema) {}
class TicketStatusInputDto extends createZodDto(ticketStatusInputSchema) {}

@ApiTags('Catalog')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'notFound')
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
  @ApiProblems('forbidden')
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
  @ApiProblems('forbidden', 'conflict', 'preconditionRequired')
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
  @ApiProblems('forbidden')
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
  @ApiProblems('forbidden')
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
  @ApiProblems('forbidden')
  duplicate(
    @Param('eventId') eventId: string,
    @Param('ticketTypeId') ticketTypeId: string,
  ): Promise<TicketTypeView> {
    return this.ticketTypes.duplicate(eventId, ticketTypeId);
  }
}
