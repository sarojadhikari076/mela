import {
  hallInputSchema,
  hallSchema,
  shiftInputSchema,
  shiftSchema,
  venueSetupSchema,
} from '@mela/contracts';
import type { HallView, ShiftView, VenueSetup } from '@mela/contracts';
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiNoContentResponse, ApiParam, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireAbility, RequireLine } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { VenueService } from '../application/venue.service.js';

class VenueSetupDto extends createZodDto(venueSetupSchema) {}
class HallInputDto extends createZodDto(hallInputSchema) {}
class HallDto extends createZodDto(hallSchema) {}
class ShiftInputDto extends createZodDto(shiftInputSchema) {}
class ShiftDto extends createZodDto(shiftSchema) {}

/**
 * A venue's setup and its halls and shifts (doc 22, P1b). Only for an organisation that offers a
 * venue (decision 670); everyone on the venue's side reads it, and owners and admins change it
 * (decision 671).
 */
@ApiTags('Venue')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@RequireLine('venue')
@Controller('organizations/:orgId/venue')
export class VenueController {
  constructor(private readonly venue: VenueService) {}

  @Get()
  @RequireAbility('read', 'Hall')
  @ZodResponse({ type: VenueSetupDto })
  setup(): Promise<VenueSetup> {
    return this.venue.setup();
  }

  @Post('halls')
  @RequireAbility('write', 'Hall')
  @ZodResponse({ status: 201, type: HallDto })
  @ApiProblems('conflict')
  createHall(@Body() body: HallInputDto): Promise<HallView> {
    return this.venue.createHall(body);
  }

  @Patch('halls/:hallId')
  @RequireAbility('write', 'Hall')
  @ZodResponse({ type: HallDto })
  @ApiProblems('conflict')
  updateHall(@Param('hallId') hallId: string, @Body() body: HallInputDto): Promise<HallView> {
    return this.venue.updateHall(hallId, body);
  }

  @Delete('halls/:hallId')
  @RequireAbility('write', 'Hall')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('conflict')
  removeHall(@Param('hallId') hallId: string): Promise<void> {
    return this.venue.removeHall(hallId);
  }

  @Post('shifts')
  @RequireAbility('write', 'Hall')
  @ZodResponse({ status: 201, type: ShiftDto })
  createShift(@Body() body: ShiftInputDto): Promise<ShiftView> {
    return this.venue.createShift(body);
  }

  @Patch('shifts/:shiftId')
  @RequireAbility('write', 'Hall')
  @ZodResponse({ type: ShiftDto })
  @ApiProblems('conflict')
  updateShift(@Param('shiftId') shiftId: string, @Body() body: ShiftInputDto): Promise<ShiftView> {
    return this.venue.updateShift(shiftId, body);
  }

  @Delete('shifts/:shiftId')
  @RequireAbility('write', 'Hall')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('conflict')
  removeShift(@Param('shiftId') shiftId: string): Promise<void> {
    return this.venue.removeShift(shiftId);
  }
}
