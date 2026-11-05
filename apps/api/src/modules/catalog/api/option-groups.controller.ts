import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiCookieAuth, ApiHeader, ApiNoContentResponse, ApiParam, ApiTags } from '@nestjs/swagger';
import {
  EVENT_EDITOR_ROLES,
  optionGroupInputSchema,
  optionGroupListSchema,
  optionGroupSchema,
} from '@ticketpulse/contracts';
import type { OptionGroupList, OptionGroupView } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { OptionGroupsService } from '../application/option-groups.service.js';

class OptionGroupInputDto extends createZodDto(optionGroupInputSchema) {}
class OptionGroupDto extends createZodDto(optionGroupSchema) {}
class OptionGroupListDto extends createZodDto(optionGroupListSchema) {}

@ApiTags('Catalog')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'notFound')
@Controller('organizations/:orgId/events/:eventId/option-groups')
export class OptionGroupsController {
  constructor(private readonly optionGroups: OptionGroupsService) {}

  @Get()
  @RequireRole()
  @ZodResponse({ type: OptionGroupListDto })
  list(@Param('eventId') eventId: string): Promise<OptionGroupList> {
    return this.optionGroups.list(eventId);
  }

  @Post()
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ZodResponse({ status: 201, type: OptionGroupDto })
  @ApiProblems('forbidden')
  create(
    @Param('eventId') eventId: string,
    @Body() body: OptionGroupInputDto,
  ): Promise<OptionGroupView> {
    return this.optionGroups.create(eventId, body);
  }

  @Patch(':groupId')
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ApiHeader({ name: 'If-Match', required: true, description: 'The version being edited' })
  @ZodResponse({ type: OptionGroupDto })
  @ApiProblems('forbidden', 'conflict', 'preconditionRequired')
  update(
    @Param('eventId') eventId: string,
    @Param('groupId') groupId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() body: OptionGroupInputDto,
  ): Promise<OptionGroupView> {
    return this.optionGroups.update(eventId, groupId, ifMatch, body);
  }

  @Delete(':groupId')
  @HttpCode(204)
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ApiNoContentResponse()
  @ApiProblems('forbidden', 'conflict')
  remove(@Param('eventId') eventId: string, @Param('groupId') groupId: string): Promise<void> {
    return this.optionGroups.remove(eventId, groupId);
  }
}
