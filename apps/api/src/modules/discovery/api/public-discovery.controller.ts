import {
  publicArtistSchema,
  publicCityListSchema,
  publicCitySchema,
  publicEventListSchema,
  publicEventSearchSchema,
  publicOrganizerSchema,
  publicSitemapSchema,
  publicVenueSchema,
} from '@mela/contracts';
import type {
  PublicArtist,
  PublicCity,
  PublicCityList,
  PublicEventList,
  PublicOrganizer,
  PublicSitemap,
  PublicVenue,
} from '@mela/contracts';
import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { DiscoveryService } from '../application/discovery.service.js';

class PublicEventSearchDto extends createZodDto(publicEventSearchSchema) {}
class PublicEventListDto extends createZodDto(publicEventListSchema) {}
class PublicCityDto extends createZodDto(publicCitySchema) {}
class PublicCityListDto extends createZodDto(publicCityListSchema) {}
class PublicArtistDto extends createZodDto(publicArtistSchema) {}
class PublicVenueDto extends createZodDto(publicVenueSchema) {}
class PublicOrganizerDto extends createZodDto(publicOrganizerSchema) {}
class PublicSitemapDto extends createZodDto(publicSitemapSchema) {}

/**
 * The public listing and search, and the pages that browse it (decisions 525 and 526). No
 * `Cache-Control`, for the reason doc 20 gives for `public/events/:slug`: the storefront caches
 * these for a minute, and a CDN copy would stretch how long a taken-down event stays listed.
 */
@ApiTags('Public')
/**
 * Read by the Next server for everyone at once, and by Mela's buyers behind their carrier's shared
 * addresses, so counting by address would stop them all. A short cache and a platform-wide budget
 * for text searches protect the database instead (decision 1062).
 */
@SkipThrottle()
@Controller('public')
export class PublicDiscoveryController {
  constructor(private readonly discovery: DiscoveryService) {}

  @Get('events')
  @Public()
  @ApiProblems('unprocessable', 'tooManyRequests')
  @ZodResponse({ type: PublicEventListDto })
  list(@Query() query: PublicEventSearchDto): Promise<PublicEventList> {
    return this.discovery.list(query);
  }

  @Get('cities')
  @Public()
  @ZodResponse({ type: PublicCityListDto })
  cities(): Promise<PublicCityList> {
    return this.discovery.cities();
  }

  @Get('sitemap')
  @Public()
  @ZodResponse({ type: PublicSitemapDto })
  sitemap(): Promise<PublicSitemap> {
    return this.discovery.sitemap();
  }

  @Get('cities/:slug')
  @Public()
  @ApiProblems('notFound')
  @ZodResponse({ type: PublicCityDto })
  city(@Param('slug') slug: string): Promise<PublicCity> {
    return this.discovery.city(slug);
  }

  @Get('artists/:slug')
  @Public()
  @ApiProblems('notFound')
  @ZodResponse({ type: PublicArtistDto })
  artist(@Param('slug') slug: string): Promise<PublicArtist> {
    return this.discovery.artist(slug);
  }

  @Get('venues/:slug')
  @Public()
  @ApiProblems('notFound')
  @ZodResponse({ type: PublicVenueDto })
  venue(@Param('slug') slug: string): Promise<PublicVenue> {
    return this.discovery.venue(slug);
  }

  @Get('organizers/:slug')
  @Public()
  @ApiProblems('notFound')
  @ZodResponse({ type: PublicOrganizerDto })
  organizer(@Param('slug') slug: string): Promise<PublicOrganizer> {
    return this.discovery.organizer(slug);
  }
}
