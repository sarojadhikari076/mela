import {
  artistOptionListSchema,
  discoveryCityListSchema,
  nameSearchSchema,
  venueOptionListSchema,
} from '@mela/contracts';
import type { ArtistOptionList, DiscoveryCityList, VenueOptionList } from '@mela/contracts';
import { Controller, Get, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireAbility } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { PlacesRepository } from '../infrastructure/places.repository.js';

class DiscoveryCityListDto extends createZodDto(discoveryCityListSchema) {}
class NameSearchDto extends createZodDto(nameSearchSchema) {}
class VenueOptionListDto extends createZodDto(venueOptionListSchema) {}
class ArtistOptionListDto extends createZodDto(artistOptionListSchema) {}

/**
 * What the event form searches as an organiser types: the cities Mela knows, and the shared venues
 * and artists (decision 532). Anyone who may edit an event may ask; nothing here is a tenant's.
 */
@ApiTags('Discovery')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'forbidden')
@Controller('organizations/:orgId/discovery')
export class OrganizerPlacesController {
  constructor(private readonly places: PlacesRepository) {}

  @Get('cities')
  @RequireAbility('write', 'Event')
  @ZodResponse({ type: DiscoveryCityListDto })
  async cities(): Promise<DiscoveryCityList> {
    return { items: await this.places.cities() };
  }

  @Get('venues')
  @RequireAbility('write', 'Event')
  @ApiProblems('unprocessable')
  @ZodResponse({ type: VenueOptionListDto })
  async venues(@Query() { q, cityId }: NameSearchDto): Promise<VenueOptionList> {
    return { items: await this.places.venues(q, cityId) };
  }

  @Get('artists')
  @RequireAbility('write', 'Event')
  @ApiProblems('unprocessable')
  @ZodResponse({ type: ArtistOptionListDto })
  async artists(@Query() { q }: NameSearchDto): Promise<ArtistOptionList> {
    return { items: await this.places.artists(q) };
  }
}
