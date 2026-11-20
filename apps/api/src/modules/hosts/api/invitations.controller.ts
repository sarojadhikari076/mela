import {
  INVITE_TOKEN_HEADER,
  householdInvitationSchema,
  rsvpInputSchema,
  type HouseholdInvitation,
} from '@mela/contracts';
import { Body, Controller, Get, Header, Headers, Param, Put } from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { ORDER_LOOKUP_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { Invitations } from '../application/invitations.service.js';

class HouseholdInvitationDto extends createZodDto(householdInvitationSchema) {}
class RsvpInputDto extends createZodDto(rsvpInputSchema) {}

/**
 * A household's invitation (doc 22, P2b; decision 927), by its own link: the key after its `#`
 * is the whole authority, sent in a header so no URL or log holds it. Public: guests have no
 * accounts and need no code to say how many are coming.
 */
@ApiTags('Family')
@ApiHeader({ name: INVITE_TOKEN_HEADER, required: true })
@ApiProblems('notFound')
@Throttle(ORDER_LOOKUP_LIMIT)
@Controller('household-invitations/:householdId')
export class HouseholdInvitationsController {
  constructor(private readonly invitations: Invitations) {}

  @Get()
  @Public()
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: HouseholdInvitationDto })
  view(
    @Param('householdId') householdId: string,
    @Headers(INVITE_TOKEN_HEADER) key: string | undefined,
  ): Promise<HouseholdInvitation> {
    return this.invitations.view(householdId, key);
  }

  @Put('rsvp')
  @Public()
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: HouseholdInvitationDto })
  @ApiProblems('conflict', 'unprocessable')
  answer(
    @Param('householdId') householdId: string,
    @Headers(INVITE_TOKEN_HEADER) key: string | undefined,
    @Body() { count }: RsvpInputDto,
  ): Promise<HouseholdInvitation> {
    return this.invitations.answer(householdId, key, count);
  }
}
