import { announcementListSchema, isUuid, type AnnouncementList } from '@mela/contracts';
import { Controller, Get, HttpCode, NotFoundException, Param, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Authenticated, RequireAbility } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { Announcements } from '../application/announcements.js';

class AnnouncementListDto extends createZodDto(announcementListSchema) {}

/** Mela's notices on an organiser's dashboard, which every member reads (decision 500). */
@ApiTags('Organizations')
@ApiCookieAuth()
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@Controller()
export class AnnouncementsController {
  constructor(private readonly announcements: Announcements) {}

  @Get('organizations/:orgId/announcements')
  @RequireAbility('read', 'Organization')
  @ZodResponse({ type: AnnouncementListDto })
  list(
    @Param('orgId') organizationId: string,
    @Session() { user }: UserSession,
  ): Promise<AnnouncementList> {
    return this.announcements.forMember(organizationId, user.id);
  }

  /** Puts it away for this person everywhere. Doing it twice is the same as once. */
  @Post('announcements/:id/dismiss')
  @Authenticated()
  @HttpCode(204)
  @ApiNoContentResponse()
  dismiss(@Param('id') id: string, @Session() { user }: UserSession): Promise<void> {
    if (!isUuid(id)) {
      throw new NotFoundException();
    }

    return this.announcements.dismiss(id, user.id);
  }
}
