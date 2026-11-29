import {
  familyGuestsSchema,
  householdInputSchema,
  householdSchema,
  inviteContactsSchema,
  invitedContactsSchema,
  keptContactsSchema,
  sendInvitationsSchema,
  sentInvitationsSchema,
  type FamilyGuests,
  type HouseholdView,
  type InvitedContacts,
  type KeptContacts,
  type SentInvitations,
} from '@mela/contracts';
import { Body, Controller, Delete, Get, Header, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { ApiProblems } from '#core/http/problem-responses.js';
import { RequireOccasion } from '#core/occasion-scope/require-occasion.js';
import { ORDER_LOOKUP_LIMIT, PHONE_CODE_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { GuestContacts } from '../application/guest-contacts.js';
import { GuestFunctions } from '../application/guest-functions.js';
import { Households } from '../application/households.service.js';
import { InvitationSends } from '../application/invitation-sends.js';

class FamilyGuestsDto extends createZodDto(familyGuestsSchema) {}
class HouseholdInputDto extends createZodDto(householdInputSchema) {}
class HouseholdDto extends createZodDto(householdSchema) {}
class InviteContactsDto extends createZodDto(inviteContactsSchema) {}
class InvitedContactsDto extends createZodDto(invitedContactsSchema) {}
class KeptContactsDto extends createZodDto(keptContactsSchema) {}
class SendInvitationsDto extends createZodDto(sendInvitationsSchema) {}
class SentInvitationsDto extends createZodDto(sentInvitationsSchema) {}

/**
 * A function's guest list (decision 1121), for any function, a palace's or one no venue booked:
 * the host and a co-host with `GUESTS`, on the family's proof, decided by `OccasionGuard`. The
 * family page's `/v1/family/bookings/:bookingId` routes answer the same for a palace's function.
 */
@ApiTags('Occasions')
@Throttle(ORDER_LOOKUP_LIMIT)
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@Controller('occasions/:occasionId')
export class OccasionGuestsController {
  constructor(
    private readonly functions: GuestFunctions,
    private readonly households: Households,
    private readonly contacts: GuestContacts,
    private readonly sends: InvitationSends,
  ) {}

  @Get('guests')
  @RequireOccasion('GUESTS')
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: FamilyGuestsDto })
  guests(@Param('occasionId') occasionId: string): Promise<FamilyGuests> {
    return this.functions.open(occasionId, (at) => this.households.guests(at));
  }

  @Post('households')
  @RequireOccasion('GUESTS')
  @ZodResponse({ status: 201, type: HouseholdDto })
  @ApiProblems('unprocessable')
  add(
    @Param('occasionId') occasionId: string,
    @Body() body: HouseholdInputDto,
  ): Promise<HouseholdView> {
    return this.functions.open(occasionId, (at) => this.households.add(at, body));
  }

  /** The caller's own contacts, picked, each invited once (decision 1126). */
  @Post('households/from-contacts')
  @RequireOccasion('GUESTS')
  @ZodResponse({ status: 201, type: InvitedContactsDto })
  @ApiProblems('unprocessable')
  inviteContacts(
    @Param('occasionId') occasionId: string,
    @Body() body: InviteContactsDto,
  ): Promise<InvitedContacts> {
    return this.functions.open(occasionId, (at) => this.contacts.invite(at, body));
  }

  /** The function's households kept as the caller's contacts, for the next one (decision 1126). */
  @Post('households/keep-as-contacts')
  @RequireOccasion('GUESTS')
  @ZodResponse({ status: 201, type: KeptContactsDto })
  @ApiProblems('unprocessable')
  keepAsContacts(@Param('occasionId') occasionId: string): Promise<KeptContacts> {
    return this.functions.open(occasionId, () => this.contacts.keep());
  }

  @Put('households/:householdId')
  @RequireOccasion('GUESTS')
  @ZodResponse({ type: HouseholdDto })
  @ApiProblems('conflict', 'unprocessable')
  change(
    @Param('occasionId') occasionId: string,
    @Param('householdId') householdId: string,
    @Body() body: HouseholdInputDto,
  ): Promise<HouseholdView> {
    return this.functions.open(occasionId, (at) => this.households.change(at, householdId, body));
  }

  @Delete('households/:householdId')
  @RequireOccasion('GUESTS')
  @HttpCode(204)
  @ApiNoContentResponse()
  remove(
    @Param('occasionId') occasionId: string,
    @Param('householdId') householdId: string,
  ): Promise<void> {
    return this.functions.open(occasionId, (at) => this.households.remove(at, householdId));
  }

  /**
   * "Send invitations" (ADR 0015): the households named, or every one not sent yet, each delivered
   * its own link by the best way Mela has to reach it, in the background.
   */
  @Post('invitations')
  @RequireOccasion('GUESTS')
  @HttpCode(202)
  @ZodResponse({ status: 202, type: SentInvitationsDto })
  @ApiProblems('conflict', 'unprocessable')
  sendInvitations(
    @Param('occasionId') occasionId: string,
    @Body() body: SendInvitationsDto,
  ): Promise<SentInvitations> {
    return this.functions.open(occasionId, (at) => this.sends.send(at, body));
  }

  /** Only a palace's function: Mela texts on the venue's plan (decisions 738 and 1121). */
  @Post('households/:householdId/text')
  @RequireOccasion('GUESTS')
  @Throttle(PHONE_CODE_LIMIT)
  @HttpCode(200)
  @ZodResponse({ status: 200, type: HouseholdDto })
  @ApiProblems('conflict', 'unprocessable', 'unavailable', 'tooManyRequests')
  text(
    @Param('occasionId') occasionId: string,
    @Param('householdId') householdId: string,
  ): Promise<HouseholdView> {
    return this.functions.open(occasionId, (at) => this.households.text(at, householdId));
  }
}
