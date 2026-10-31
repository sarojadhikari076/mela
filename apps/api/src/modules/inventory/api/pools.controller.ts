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
  poolInputSchema,
  poolListSchema,
  poolSchema,
  problemSchema,
} from '@ticketpulse/contracts';
import type { PoolList, PoolView } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
import { PoolsService } from '../application/pools.service.js';

class PoolInputDto extends createZodDto(poolInputSchema) {}
class PoolDto extends createZodDto(poolSchema) {}
class PoolListDto extends createZodDto(poolListSchema) {}
class PoolProblemDto extends createZodDto(problemSchema) {}

@ApiTags('Inventory')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiUnauthorizedResponse({ type: PoolProblemDto.Output })
@ApiNotFoundResponse({ type: PoolProblemDto.Output })
@Controller('organizations/:orgId/events/:eventId/pools')
export class PoolsController {
  constructor(private readonly pools: PoolsService) {}

  @Get()
  @RequireRole()
  @ZodResponse({ type: PoolListDto })
  list(@Param('eventId') eventId: string): Promise<PoolList> {
    return this.pools.list(eventId);
  }

  @Post()
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ZodResponse({ status: 201, type: PoolDto })
  @ApiForbiddenResponse({ type: PoolProblemDto.Output })
  create(@Param('eventId') eventId: string, @Body() body: PoolInputDto): Promise<PoolView> {
    return this.pools.create(eventId, body);
  }

  @Patch(':poolId')
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ApiHeader({ name: 'If-Match', required: true, description: 'The version being edited' })
  @ZodResponse({ type: PoolDto })
  @ApiForbiddenResponse({ type: PoolProblemDto.Output })
  @ApiConflictResponse({ type: PoolProblemDto.Output })
  @ApiResponse({ status: 428, type: PoolProblemDto.Output })
  update(
    @Param('eventId') eventId: string,
    @Param('poolId') poolId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() body: PoolInputDto,
  ): Promise<PoolView> {
    return this.pools.update(eventId, poolId, ifMatch, body);
  }
}
