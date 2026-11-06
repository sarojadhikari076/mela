import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiCookieAuth, ApiHeader, ApiParam, ApiTags } from '@nestjs/swagger';
import {
  issueCountsSchema,
  issueDetailSchema,
  issueListSchema,
  issueMessageInputSchema,
  listIssuesQuerySchema,
  logIssueSchema,
  organizationRoleSchema,
  updateIssueSchema,
  type IssueCounts,
  type IssueDetail,
  type IssueList,
} from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { z } from 'zod';

import { AllowWhileSuspended, RequireAbility } from '#core/authorization/policy.js';
import { parseVersion } from '#core/http/if-match.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { IssuesService } from '../application/issues.service.js';

const OK = 200;

class IssueDetailDto extends createZodDto(issueDetailSchema) {}
class IssueListDto extends createZodDto(issueListSchema) {}
class IssueCountsDto extends createZodDto(issueCountsSchema) {}
class ListIssuesQueryDto extends createZodDto(listIssuesQuerySchema) {}
class IssueCountsQueryDto extends createZodDto(z.object({ eventId: z.uuid().optional() })) {}
class UpdateIssueDto extends createZodDto(updateIssueSchema) {}
class IssueMessageInputDto extends createZodDto(issueMessageInputSchema) {}
class LogIssueDto extends createZodDto(logIssueSchema) {}
class IssueAssigneesDto extends createZodDto(
  z.object({
    items: z.array(z.object({ userId: z.uuid(), name: z.string(), role: organizationRoleSchema })),
  }),
) {}

/** The organiser's inbox. Doc 14, decision 267: finance doesn't work reports. */
@ApiTags('Issues')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@Controller('organizations/:orgId')
export class IssuesController {
  constructor(private readonly issues: IssuesService) {}

  @Get('issues')
  @RequireAbility('read', 'Issue')
  @ZodResponse({ type: IssueListDto })
  list(@Query() query: ListIssuesQueryDto): Promise<IssueList> {
    return this.issues.list(query);
  }

  @Get('issues/summary')
  @RequireAbility('read', 'Issue')
  @ZodResponse({ type: IssueCountsDto })
  counts(@Query() { eventId }: IssueCountsQueryDto): Promise<IssueCounts> {
    return this.issues.counts(eventId);
  }

  @Get('issues/:issueId')
  @RequireAbility('read', 'Issue')
  @ZodResponse({ type: IssueDetailDto })
  find(@Param('issueId') issueId: string): Promise<IssueDetail> {
    return this.issues.find(issueId);
  }

  @Get('issues/:issueId/assignees')
  @RequireAbility('read', 'Issue')
  @ZodResponse({ type: IssueAssigneesDto })
  assignees(@Param('issueId') issueId: string) {
    return this.issues.assignees(issueId);
  }

  @AllowWhileSuspended()
  @Patch('issues/:issueId')
  @RequireAbility('write', 'Issue')
  @ApiHeader({ name: 'If-Match', required: true })
  @ApiProblems('conflict')
  @ZodResponse({ type: IssueDetailDto })
  update(
    @Param('issueId') issueId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() input: UpdateIssueDto,
  ): Promise<IssueDetail> {
    return this.issues.update(issueId, parseVersion(ifMatch), input);
  }

  @AllowWhileSuspended()
  @Post('issues/:issueId/messages')
  @RequireAbility('write', 'Issue')
  @HttpCode(OK)
  @ApiProblems('conflict')
  @ZodResponse({ status: OK, type: IssueDetailDto })
  addMessage(
    @Param('issueId') issueId: string,
    @Body() input: IssueMessageInputDto,
  ): Promise<IssueDetail> {
    return this.issues.addMessage(issueId, input);
  }

  /** An item handed in, or anything else the team notices itself. */
  @Post('events/:eventId/issues')
  @RequireAbility('write', 'Issue')
  @ZodResponse({ status: 201, type: IssueDetailDto })
  log(@Param('eventId') eventId: string, @Body() input: LogIssueDto): Promise<IssueDetail> {
    return this.issues.log(eventId, input);
  }
}
