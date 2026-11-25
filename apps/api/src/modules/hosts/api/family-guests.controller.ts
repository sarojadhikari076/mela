import {
  FAMILY_TOKEN_HEADER,
  familyGuestsSchema,
  householdInputSchema,
  householdSchema,
  type FamilyGuests,
  type HouseholdView,
} from '@mela/contracts';
import { Body, Controller, Delete, Get, Header, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiHeader, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';
import { FamilyCredentials, type FamilyCredential } from '#core/family-proof/family-callers.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { ORDER_LOOKUP_LIMIT, PHONE_CODE_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { Households } from '../application/households.service.js';

class FamilyGuestsDto extends createZodDto(familyGuestsSchema) {}
class HouseholdInputDto extends createZodDto(householdInputSchema) {}
class HouseholdDto extends createZodDto(householdSchema) {}

/**
 * The family's guest list (doc 22, P2b; decisions 926 to 929), for the host and a delegate with
 * GUESTS, on the family's proof of their number like the rest of their page.
 */
@ApiTags('Family')
@ApiHeader({ name: FAMILY_TOKEN_HEADER, required: false })
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@Throttle(ORDER_LOOKUP_LIMIT)
@Controller('family/bookings/:bookingId')
export class FamilyGuestsController {
  constructor(private readonly households: Households) {}

  @Get('guests')
  @Public()
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: FamilyGuestsDto })
  guests(
    @FamilyCredentials() credential: FamilyCredential,
    @Param('bookingId') bookingId: string,
  ): Promise<FamilyGuests> {
    return this.households.onFamilyPage(credential, bookingId, (at) => this.households.guests(at));
  }

  @Post('households')
  @Public()
  @ZodResponse({ status: 201, type: HouseholdDto })
  @ApiProblems('unprocessable')
  add(
    @FamilyCredentials() credential: FamilyCredential,
    @Param('bookingId') bookingId: string,
    @Body() body: HouseholdInputDto,
  ): Promise<HouseholdView> {
    return this.households.onFamilyPage(credential, bookingId, (at) =>
      this.households.add(at, body),
    );
  }

  @Put('households/:householdId')
  @Public()
  @ZodResponse({ type: HouseholdDto })
  @ApiProblems('conflict', 'unprocessable')
  change(
    @FamilyCredentials() credential: FamilyCredential,
    @Param('bookingId') bookingId: string,
    @Param('householdId') householdId: string,
    @Body() body: HouseholdInputDto,
  ): Promise<HouseholdView> {
    return this.households.onFamilyPage(credential, bookingId, (at) =>
      this.households.change(at, householdId, body),
    );
  }

  @Delete('households/:householdId')
  @Public()
  @HttpCode(204)
  @ApiNoContentResponse()
  remove(
    @FamilyCredentials() credential: FamilyCredential,
    @Param('bookingId') bookingId: string,
    @Param('householdId') householdId: string,
  ): Promise<void> {
    return this.households.onFamilyPage(credential, bookingId, (at) =>
      this.households.remove(at, householdId),
    );
  }

  @Post('households/:householdId/text')
  @Public()
  @Throttle(PHONE_CODE_LIMIT)
  @HttpCode(200)
  @ZodResponse({ status: 200, type: HouseholdDto })
  @ApiProblems('conflict', 'unprocessable', 'unavailable', 'tooManyRequests')
  text(
    @FamilyCredentials() credential: FamilyCredential,
    @Param('bookingId') bookingId: string,
    @Param('householdId') householdId: string,
  ): Promise<HouseholdView> {
    return this.households.onFamilyPage(credential, bookingId, (at) =>
      this.households.text(at, householdId),
    );
  }
}
