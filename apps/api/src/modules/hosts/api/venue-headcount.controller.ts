import { headcountSchema, type Headcount } from '@mela/contracts';
import { Controller, Get, Param } from '@nestjs/common';
import { ApiCookieAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireAbility, RequireLine } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { VenueHeadcount } from '../application/venue-headcount.service.js';

class HeadcountDto extends createZodDto(headcountSchema) {}

/**
 * What a venue reads of a family's guests (doc 22, rule 4; decision 929): the counts, so the
 * kitchen knows how many to plate for. Never a household's name, number or answer.
 */
@ApiTags('Bookings')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@RequireLine('venue')
@Controller('organizations/:orgId/venue/bookings/:bookingId')
export class VenueHeadcountController {
  constructor(private readonly headcount: VenueHeadcount) {}

  @Get('headcount')
  @RequireAbility('read', 'Booking')
  @ZodResponse({ type: HeadcountDto })
  of(@Param('bookingId') bookingId: string): Promise<Headcount> {
    return this.headcount.of(bookingId);
  }
}
