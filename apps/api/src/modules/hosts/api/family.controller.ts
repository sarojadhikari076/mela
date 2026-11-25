import {
  FAMILY_TOKEN_HEADER,
  delegateChangeSchema,
  delegateSchema,
  familyBookingListSchema,
  familyBookingSchema,
  familyCodeRequestSchema,
  familySessionRequestSchema,
  familySessionSchema,
  newDelegateSchema,
  type DelegateView,
  type FamilyBooking,
  type FamilyBookingList,
  type FamilySession,
} from '@mela/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiAcceptedResponse, ApiHeader, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';
import { FamilyCredentials, type FamilyCredential } from '#core/family-proof/family-callers.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { ORDER_LOOKUP_LIMIT, TICKET_LOOKUP_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { Delegates } from '../application/delegates.service.js';
import { FamilyCodes } from '../application/family-codes.js';
import { FamilyPages } from '../application/family-pages.js';
import { FamilyView } from '../application/family-view.js';

class FamilyCodeRequestDto extends createZodDto(familyCodeRequestSchema) {}
class FamilySessionRequestDto extends createZodDto(familySessionRequestSchema) {}
class FamilySessionDto extends createZodDto(familySessionSchema) {}
class FamilyBookingListDto extends createZodDto(familyBookingListSchema) {}
class FamilyBookingDto extends createZodDto(familyBookingSchema) {}
class NewDelegateDto extends createZodDto(newDelegateSchema) {}
class DelegateChangeDto extends createZodDto(delegateChangeSchema) {}
class DelegateDto extends createZodDto(delegateSchema) {}

/**
 * The family's page (doc 22, P2a; decisions 922 to 925). Public, because families have no
 * accounts: a code texted to the number proves it, and the browser's signed proof, sent in a
 * header so no URL or log holds it, is the whole of their authority. Never a venue member's role.
 */
@ApiTags('Family')
@Controller('family')
export class FamilyController {
  constructor(
    private readonly codes: FamilyCodes,
    private readonly pages: FamilyPages,
    private readonly page: FamilyView,
    private readonly delegates: Delegates,
  ) {}

  @Post('codes')
  @Public()
  @Throttle(TICKET_LOOKUP_LIMIT)
  @HttpCode(202)
  @ApiAcceptedResponse()
  @ApiProblems('unprocessable', 'unavailable', 'tooManyRequests')
  requestCode(@Body() body: FamilyCodeRequestDto): Promise<void> {
    return this.codes.request(body);
  }

  @Post('sessions')
  @Public()
  @Throttle(TICKET_LOOKUP_LIMIT)
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ status: 200, type: FamilySessionDto })
  @ApiProblems('unprocessable', 'tooManyRequests')
  prove(@Body() body: FamilySessionRequestDto): Promise<FamilySession> {
    return this.codes.verify(body);
  }

  @Get('bookings')
  @Public()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @Header('Cache-Control', 'no-store')
  @ApiHeader({ name: FAMILY_TOKEN_HEADER, required: false })
  @ZodResponse({ type: FamilyBookingListDto })
  @ApiProblems('unauthorized')
  list(@FamilyCredentials() credential: FamilyCredential): Promise<FamilyBookingList> {
    return this.pages.list(credential);
  }

  @Get('bookings/:bookingId')
  @Public()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @Header('Cache-Control', 'no-store')
  @ApiHeader({ name: FAMILY_TOKEN_HEADER, required: false })
  @ZodResponse({ type: FamilyBookingDto })
  @ApiProblems('unauthorized', 'notFound')
  view(
    @FamilyCredentials() credential: FamilyCredential,
    @Param('bookingId') bookingId: string,
  ): Promise<FamilyBooking> {
    return this.page.read(credential, bookingId);
  }

  @Post('bookings/:bookingId/delegates')
  @Public()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @ApiHeader({ name: FAMILY_TOKEN_HEADER, required: false })
  @ZodResponse({ status: 201, type: DelegateDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict', 'unprocessable')
  addDelegate(
    @FamilyCredentials() credential: FamilyCredential,
    @Param('bookingId') bookingId: string,
    @Body() body: NewDelegateDto,
  ): Promise<DelegateView> {
    return this.delegates.add(credential, bookingId, body);
  }

  @Patch('bookings/:bookingId/delegates/:delegateId')
  @Public()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @ApiHeader({ name: FAMILY_TOKEN_HEADER, required: false })
  @ZodResponse({ type: DelegateDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound')
  changeDelegate(
    @FamilyCredentials() credential: FamilyCredential,
    @Param('bookingId') bookingId: string,
    @Param('delegateId') delegateId: string,
    @Body() body: DelegateChangeDto,
  ): Promise<DelegateView> {
    return this.delegates.change(credential, bookingId, delegateId, body);
  }

  @Delete('bookings/:bookingId/delegates/:delegateId')
  @Public()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @HttpCode(204)
  @ApiHeader({ name: FAMILY_TOKEN_HEADER, required: false })
  @ApiNoContentResponse()
  @ApiProblems('unauthorized', 'forbidden', 'notFound')
  removeDelegate(
    @FamilyCredentials() credential: FamilyCredential,
    @Param('bookingId') bookingId: string,
    @Param('delegateId') delegateId: string,
  ): Promise<void> {
    return this.delegates.remove(credential, bookingId, delegateId);
  }
}
