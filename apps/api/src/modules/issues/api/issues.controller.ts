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
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  ISSUE_ROLES,
  issueCountsSchema,
  issueDetailSchema,
  issueListSchema,
  issueMessageInputSchema,
  listIssuesQuerySchema,
  logIssueSchema,
  organizationRoleSchema,
  problemSchema,
  updateIssueSchema,
  type IssueCounts,
  type IssueDetail,
  type IssueList,
} from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { z } from 'zod';

import { AllowWhileSuspended, RequireRole } from '../../../core/authorization/policy.js';
import { parseVersion } from '../../../core/http/if-match.js';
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
class IssueProblemDto extends createZodDto(problemSchema) {}

/** The organiser's inbox. Doc 14, decision 267: finance doesn't work reports. */
@ApiTags('Issues')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiUnauthorizedResponse({ type: IssueProblemDto.Output })
@ApiForbiddenResponse({ type: IssueProblemDto.Output })
@ApiNotFoundResponse({ type: IssueProblemDto.Output })
@Controller('organizations/:orgId')
export class IssuesController {
  constructor(private readonly issues: IssuesService) {}

  @Get('issues')
  @RequireRole(...ISSUE_ROLES)
  @ZodResponse({ type: IssueListDto })
  list(@Query() query: ListIssuesQueryDto): Promise<IssueList> {
    return this.issues.list(query);
  }

  @Get('issues/summary')
  @RequireRole(...ISSUE_ROLES)
  @ZodResponse({ type: IssueCountsDto })
  counts(@Query() { eventId }: IssueCountsQueryDto): Promise<IssueCounts> {
    return this.issues.counts(eventId);
  }

  @Get('issues/:issueId')
  @RequireRole(...ISSUE_ROLES)
  @ZodResponse({ type: IssueDetailDto })
  find(@Param('issueId') issueId: string): Promise<IssueDetail> {
    return this.issues.find(issueId);
  }

  @Get('issues/:issueId/assignees')
  @RequireRole(...ISSUE_ROLES)
  @ZodResponse({ type: IssueAssigneesDto })
  assignees(@Param('issueId') issueId: string) {
    return this.issues.assignees(issueId);
  }

  @AllowWhileSuspended()
  @Patch('issues/:issueId')
  @RequireRole(...ISSUE_ROLES)
  @ApiHeader({ name: 'If-Match', required: true })
  @ApiConflictResponse({ type: IssueProblemDto.Output })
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
  @RequireRole(...ISSUE_ROLES)
  @HttpCode(OK)
  @ApiConflictResponse({ type: IssueProblemDto.Output })
  @ZodResponse({ status: OK, type: IssueDetailDto })
  addMessage(
    @Param('issueId') issueId: string,
    @Body() input: IssueMessageInputDto,
  ): Promise<IssueDetail> {
    return this.issues.addMessage(issueId, input);
  }

  /** An item handed in, or anything else the team notices itself. */
  @Post('events/:eventId/issues')
  @RequireRole(...ISSUE_ROLES)
  @ZodResponse({ status: 201, type: IssueDetailDto })
  log(@Param('eventId') eventId: string, @Body() input: LogIssueDto): Promise<IssueDetail> {
    return this.issues.log(eventId, input);
  }
}
