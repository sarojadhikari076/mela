import {
  bookingTermsInputSchema,
  bookingTermsSchema,
  menuPackageInputSchema,
  menuPackageSchema,
  peakPriceInputSchema,
  peakPriceSchema,
  venueAddOnInputSchema,
  venueAddOnSchema,
} from '@mela/contracts';
import type { BookingTerms, MenuPackageView, PeakPriceView, VenueAddOnView } from '@mela/contracts';
import { Body, Controller, Delete, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiCookieAuth, ApiNoContentResponse, ApiParam, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireAbility, RequireLine } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { PriceCardService } from '../application/price-card.service.js';

class MenuPackageInputDto extends createZodDto(menuPackageInputSchema) {}
class MenuPackageDto extends createZodDto(menuPackageSchema) {}
class VenueAddOnInputDto extends createZodDto(venueAddOnInputSchema) {}
class VenueAddOnDto extends createZodDto(venueAddOnSchema) {}
class PeakPriceInputDto extends createZodDto(peakPriceInputSchema) {}
class PeakPriceDto extends createZodDto(peakPriceSchema) {}
class BookingTermsInputDto extends createZodDto(bookingTermsInputSchema) {}
class BookingTermsDto extends createZodDto(bookingTermsSchema) {}

/**
 * A venue's price card: per-plate packages and their menus, add-ons, peak prices and booking
 * terms (doc 22, P1b). Read through `GET /venue` with the halls; changed only by owners and admins,
 * since prices are the business's (decision 671).
 */
@ApiTags('Venue')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@RequireLine('venue')
@Controller('organizations/:orgId/venue')
export class PriceCardController {
  constructor(private readonly prices: PriceCardService) {}

  @Post('packages')
  @RequireAbility('write', 'Hall')
  @ZodResponse({ status: 201, type: MenuPackageDto })
  createPackage(@Body() body: MenuPackageInputDto): Promise<MenuPackageView> {
    return this.prices.createPackage(body);
  }

  @Patch('packages/:packageId')
  @RequireAbility('write', 'Hall')
  @ZodResponse({ type: MenuPackageDto })
  updatePackage(
    @Param('packageId') packageId: string,
    @Body() body: MenuPackageInputDto,
  ): Promise<MenuPackageView> {
    return this.prices.updatePackage(packageId, body);
  }

  @Delete('packages/:packageId')
  @RequireAbility('write', 'Hall')
  @HttpCode(204)
  @ApiNoContentResponse()
  removePackage(@Param('packageId') packageId: string): Promise<void> {
    return this.prices.removePackage(packageId);
  }

  @Post('add-ons')
  @RequireAbility('write', 'Hall')
  @ZodResponse({ status: 201, type: VenueAddOnDto })
  createAddOn(@Body() body: VenueAddOnInputDto): Promise<VenueAddOnView> {
    return this.prices.createAddOn(body);
  }

  @Patch('add-ons/:addOnId')
  @RequireAbility('write', 'Hall')
  @ZodResponse({ type: VenueAddOnDto })
  updateAddOn(
    @Param('addOnId') addOnId: string,
    @Body() body: VenueAddOnInputDto,
  ): Promise<VenueAddOnView> {
    return this.prices.updateAddOn(addOnId, body);
  }

  @Delete('add-ons/:addOnId')
  @RequireAbility('write', 'Hall')
  @HttpCode(204)
  @ApiNoContentResponse()
  removeAddOn(@Param('addOnId') addOnId: string): Promise<void> {
    return this.prices.removeAddOn(addOnId);
  }

  @Post('peak-prices')
  @RequireAbility('write', 'Hall')
  @ZodResponse({ status: 201, type: PeakPriceDto })
  createPeakPrice(@Body() body: PeakPriceInputDto): Promise<PeakPriceView> {
    return this.prices.createPeakPrice(body);
  }

  @Patch('peak-prices/:peakPriceId')
  @RequireAbility('write', 'Hall')
  @ZodResponse({ type: PeakPriceDto })
  updatePeakPrice(
    @Param('peakPriceId') peakPriceId: string,
    @Body() body: PeakPriceInputDto,
  ): Promise<PeakPriceView> {
    return this.prices.updatePeakPrice(peakPriceId, body);
  }

  @Delete('peak-prices/:peakPriceId')
  @RequireAbility('write', 'Hall')
  @HttpCode(204)
  @ApiNoContentResponse()
  removePeakPrice(@Param('peakPriceId') peakPriceId: string): Promise<void> {
    return this.prices.removePeakPrice(peakPriceId);
  }

  @Put('terms')
  @RequireAbility('write', 'Hall')
  @ZodResponse({ type: BookingTermsDto })
  setTerms(@Body() body: BookingTermsInputDto): Promise<BookingTerms> {
    return this.prices.setTerms(body);
  }
}
