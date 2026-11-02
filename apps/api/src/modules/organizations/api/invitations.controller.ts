import { Throttle } from '@nestjs/throttler';
import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import {
  invitationListSchema,
  invitationPreviewSchema,
  invitationSchema,
  invitationTokenSchema,
  inviteMemberSchema,
  membershipSchema,
  problemSchema,
} from '@ticketpulse/contracts';
import type {
  InvitationList,
  InvitationPreview,
  InvitationView,
  Membership,
} from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Authenticated, Public, RequireRole } from '../../../core/authorization/policy.js';
import { INVITATION_LIMIT } from '../../../core/rate-limit/rate-limit.module.js';
import { InvitationsService } from '../application/invitations.service.js';

class InviteMemberDto extends createZodDto(inviteMemberSchema) {}
class InvitationDto extends createZodDto(invitationSchema) {}
class InvitationListDto extends createZodDto(invitationListSchema) {}
class InvitationTokenDto extends createZodDto(invitationTokenSchema) {}
class InvitationPreviewDto extends createZodDto(invitationPreviewSchema) {}
class AcceptedMembershipDto extends createZodDto(membershipSchema) {}
class InvitationProblemDto extends createZodDto(problemSchema) {}

const OK = 200;

@ApiTags('Organizations')
@ApiCookieAuth()
@Controller()
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Get('organizations/:orgId/invitations')
  @RequireRole('owner', 'admin')
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ type: InvitationListDto })
  @ApiUnauthorizedResponse({ type: InvitationProblemDto.Output })
  @ApiForbiddenResponse({ type: InvitationProblemDto.Output })
  @ApiNotFoundResponse({ type: InvitationProblemDto.Output })
  async list(): Promise<InvitationList> {
    return { items: await this.invitations.listPending() };
  }

  @Post('organizations/:orgId/invitations')
  @Throttle(INVITATION_LIMIT)
  @RequireRole('owner', 'admin')
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ status: 201, type: InvitationDto })
  @ApiUnauthorizedResponse({ type: InvitationProblemDto.Output })
  @ApiForbiddenResponse({ type: InvitationProblemDto.Output })
  @ApiNotFoundResponse({ type: InvitationProblemDto.Output })
  @ApiConflictResponse({ type: InvitationProblemDto.Output })
  invite(@Body() body: InviteMemberDto, @Session() { user }: UserSession): Promise<InvitationView> {
    return this.invitations.invite(body, user.id);
  }

  @Post('organizations/:orgId/invitations/:invitationId/resend')
  @Throttle(INVITATION_LIMIT)
  @RequireRole('owner', 'admin')
  @HttpCode(204)
  @ApiParam({ name: 'orgId', type: String })
  @ApiUnauthorizedResponse({ type: InvitationProblemDto.Output })
  @ApiForbiddenResponse({ type: InvitationProblemDto.Output })
  @ApiNotFoundResponse({ type: InvitationProblemDto.Output })
  resend(@Param('invitationId') invitationId: string): Promise<void> {
    return this.invitations.resend(invitationId);
  }

  @Delete('organizations/:orgId/invitations/:invitationId')
  @RequireRole('owner', 'admin')
  @HttpCode(204)
  @ApiParam({ name: 'orgId', type: String })
  @ApiUnauthorizedResponse({ type: InvitationProblemDto.Output })
  @ApiForbiddenResponse({ type: InvitationProblemDto.Output })
  @ApiNotFoundResponse({ type: InvitationProblemDto.Output })
  revoke(@Param('invitationId') invitationId: string): Promise<void> {
    return this.invitations.revoke(invitationId);
  }

  @Post('invitations/preview')
  @Throttle(INVITATION_LIMIT)
  @Public()
  @HttpCode(OK)
  @ZodResponse({ status: OK, type: InvitationPreviewDto })
  @ApiNotFoundResponse({ type: InvitationProblemDto.Output })
  preview(@Body() { token }: InvitationTokenDto): Promise<InvitationPreview> {
    return this.invitations.preview(token);
  }

  @Post('invitations/accept')
  @Throttle(INVITATION_LIMIT)
  @Authenticated()
  @HttpCode(OK)
  @ZodResponse({ status: OK, type: AcceptedMembershipDto })
  @ApiUnauthorizedResponse({ type: InvitationProblemDto.Output })
  @ApiForbiddenResponse({ type: InvitationProblemDto.Output })
  @ApiNotFoundResponse({ type: InvitationProblemDto.Output })
  @ApiConflictResponse({ type: InvitationProblemDto.Output })
  accept(
    @Body() { token }: InvitationTokenDto,
    @Session() { user }: UserSession,
  ): Promise<Membership> {
    return this.invitations.accept(token, user);
  }
}
