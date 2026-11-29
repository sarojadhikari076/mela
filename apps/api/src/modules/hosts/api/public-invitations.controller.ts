import { publicInvitationSchema, type PublicInvitation } from '@mela/contracts';
import { Controller, Get, Header, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { ORDER_LOOKUP_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { PublicInvitations } from '../application/public-invitations.js';

class PublicInvitationDto extends createZodDto(publicInvitationSchema) {}

/**
 * A function's public invitation (ADR 0015), by the code its shared link carries. Public, as
 * anyone the family shares it with may open it; throttled, as a code is the whole of its key.
 */
@ApiTags('Family')
@ApiProblems('notFound')
@Throttle(ORDER_LOOKUP_LIMIT)
@Controller('invites')
export class PublicInvitationsController {
  constructor(private readonly invitations: PublicInvitations) {}

  @Get(':code')
  @Public()
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: PublicInvitationDto })
  read(@Param('code') code: string): Promise<PublicInvitation> {
    return this.invitations.read(code);
  }
}
