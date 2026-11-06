import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiNoContentResponse, ApiParam, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import {
  invitationListSchema,
  invitationPreviewSchema,
  invitationSchema,
  invitationTokenSchema,
  inviteMemberSchema,
  membershipSchema,
} from '@ticketpulse/contracts';
import type {
  InvitationList,
  InvitationPreview,
  InvitationView,
  Membership,
} from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Authenticated, Public, RequireAbility } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { INVITATION_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { InvitationsService } from '../application/invitations.service.js';

class InviteMemberDto extends createZodDto(inviteMemberSchema) {}
class InvitationDto extends createZodDto(invitationSchema) {}
class InvitationListDto extends createZodDto(invitationListSchema) {}
class InvitationTokenDto extends createZodDto(invitationTokenSchema) {}
class InvitationPreviewDto extends createZodDto(invitationPreviewSchema) {}
class AcceptedMembershipDto extends createZodDto(membershipSchema) {}

const OK = 200;

@ApiTags('Organizations')
@ApiCookieAuth()
@Controller()
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Get('organizations/:orgId/invitations')
  @RequireAbility('write', 'Team')
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ type: InvitationListDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound')
  async list(): Promise<InvitationList> {
    return { items: await this.invitations.listPending() };
  }

  @Post('organizations/:orgId/invitations')
  @Throttle(INVITATION_LIMIT)
  @RequireAbility('write', 'Team')
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ status: 201, type: InvitationDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict')
  invite(@Body() body: InviteMemberDto, @Session() { user }: UserSession): Promise<InvitationView> {
    return this.invitations.invite(body, user.id);
  }

  @Post('organizations/:orgId/invitations/:invitationId/resend')
  @Throttle(INVITATION_LIMIT)
  @RequireAbility('write', 'Team')
  @HttpCode(204)
  @ApiParam({ name: 'orgId', type: String })
  @ApiNoContentResponse()
  @ApiProblems('unauthorized', 'forbidden', 'notFound')
  resend(@Param('invitationId') invitationId: string): Promise<void> {
    return this.invitations.resend(invitationId);
  }

  @Delete('organizations/:orgId/invitations/:invitationId')
  @RequireAbility('write', 'Team')
  @HttpCode(204)
  @ApiParam({ name: 'orgId', type: String })
  @ApiNoContentResponse()
  @ApiProblems('unauthorized', 'forbidden', 'notFound')
  revoke(@Param('invitationId') invitationId: string): Promise<void> {
    return this.invitations.revoke(invitationId);
  }

  @Post('invitations/preview')
  @Throttle(INVITATION_LIMIT)
  @Public()
  @HttpCode(OK)
  @ZodResponse({ status: OK, type: InvitationPreviewDto })
  @ApiProblems('notFound')
  preview(@Body() { token }: InvitationTokenDto): Promise<InvitationPreview> {
    return this.invitations.preview(token);
  }

  @Post('invitations/accept')
  @Throttle(INVITATION_LIMIT)
  @Authenticated()
  @HttpCode(OK)
  @ZodResponse({ status: OK, type: AcceptedMembershipDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict')
  accept(
    @Body() { token }: InvitationTokenDto,
    @Session() { user }: UserSession,
  ): Promise<Membership> {
    return this.invitations.accept(token, user);
  }
}
