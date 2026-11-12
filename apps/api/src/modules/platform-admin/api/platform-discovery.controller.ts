import {
  cityInputSchema,
  featuredOrderSchema,
  mergeCandidateListSchema,
  mergeInputSchema,
  nameSearchSchema,
  platformDiscoverySchema,
} from '@mela/contracts';
import type { MergeCandidateList, PlatformDiscovery } from '@mela/contracts';
import { Body, Controller, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePlatformRole } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { PlatformDiscoveryService } from '../application/platform-discovery.service.js';

class PlatformDiscoveryDto extends createZodDto(platformDiscoverySchema) {}
class FeaturedOrderDto extends createZodDto(featuredOrderSchema) {}
class MergeInputDto extends createZodDto(mergeInputSchema) {}
class MergeCandidateListDto extends createZodDto(mergeCandidateListSchema) {}
class NameSearchDto extends createZodDto(nameSearchSchema) {}
class CityInputDto extends createZodDto(cityInputSchema) {}

/**
 * The console's Discovery page (decision 533). Support reads it; only admins change it, as with
 * every console action (decision 270), and every change is in the platform log.
 */
@ApiTags('Platform')
@ApiCookieAuth()
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@RequirePlatformRole()
@Controller('platform/discovery')
export class PlatformDiscoveryController {
  constructor(private readonly discovery: PlatformDiscoveryService) {}

  @Get()
  @ZodResponse({ type: PlatformDiscoveryDto })
  overview(): Promise<PlatformDiscovery> {
    return this.discovery.overview();
  }

  @Put('featured')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('unprocessable')
  setFeatured(@Body() { eventIds }: FeaturedOrderDto): Promise<void> {
    return this.discovery.setFeatured(eventIds);
  }

  @Get('artists')
  @ZodResponse({ type: MergeCandidateListDto })
  artists(@Query() { q }: NameSearchDto): Promise<MergeCandidateList> {
    return this.discovery.candidates('artist', q);
  }

  @Get('venues')
  @ZodResponse({ type: MergeCandidateListDto })
  venues(@Query() { q }: NameSearchDto): Promise<MergeCandidateList> {
    return this.discovery.candidates('venue', q);
  }

  @Post('artists/:id/merge')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  mergeArtist(@Param('id') id: string, @Body() { intoId }: MergeInputDto): Promise<void> {
    return this.discovery.mergeArtist(id, intoId);
  }

  @Post('venues/:id/merge')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  mergeVenue(@Param('id') id: string, @Body() { intoId }: MergeInputDto): Promise<void> {
    return this.discovery.mergeVenue(id, intoId);
  }

  @Post('cities')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('conflict', 'unprocessable')
  addCity(@Body() city: CityInputDto): Promise<void> {
    return this.discovery.addCity(city);
  }

  @Put('cities/:id')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('unprocessable')
  changeCity(@Param('id') id: string, @Body() city: CityInputDto): Promise<void> {
    return this.discovery.changeCity(id, city);
  }
}
