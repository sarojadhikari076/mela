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
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  EVENT_EDITOR_ROLES,
  optionGroupInputSchema,
  optionGroupListSchema,
  optionGroupSchema,
  problemSchema,
} from '@ticketpulse/contracts';
import type { OptionGroupList, OptionGroupView } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
import { OptionGroupsService } from '../application/option-groups.service.js';

class OptionGroupInputDto extends createZodDto(optionGroupInputSchema) {}
class OptionGroupDto extends createZodDto(optionGroupSchema) {}
class OptionGroupListDto extends createZodDto(optionGroupListSchema) {}
class OptionGroupProblemDto extends createZodDto(problemSchema) {}

@ApiTags('Catalog')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiUnauthorizedResponse({ type: OptionGroupProblemDto.Output })
@ApiNotFoundResponse({ type: OptionGroupProblemDto.Output })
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
  @ApiForbiddenResponse({ type: OptionGroupProblemDto.Output })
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
  @ApiForbiddenResponse({ type: OptionGroupProblemDto.Output })
  @ApiConflictResponse({ type: OptionGroupProblemDto.Output })
  @ApiResponse({ status: 428, type: OptionGroupProblemDto.Output })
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
  @ApiForbiddenResponse({ type: OptionGroupProblemDto.Output })
  @ApiConflictResponse({ type: OptionGroupProblemDto.Output })
  remove(@Param('eventId') eventId: string, @Param('groupId') groupId: string): Promise<void> {
    return this.optionGroups.remove(eventId, groupId);
  }
}
