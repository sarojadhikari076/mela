import { Body, Controller, Get, Header, Headers, HttpCode, Param, Post } from '@nestjs/common';
import { ApiConflictResponse, ApiHeader, ApiNotFoundResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  problemSchema,
  reportedIssueSchema,
  reporterIssueSchema,
  reporterMessageInputSchema,
  reportIssueSchema,
  type ReportedIssue,
  type ReporterIssue,
} from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '../../../core/authorization/policy.js';
import {
  ISSUE_LINK_LIMIT,
  ISSUE_REPORT_LIMIT,
} from '../../../core/rate-limit/rate-limit.module.js';
import { ReporterIssuesService } from '../application/reporter-issues.service.js';

const ISSUE_TOKEN = 'x-issue-token';
const ORDER_TOKEN = 'x-order-token';
const OK = 200;

class ReportIssueDto extends createZodDto(reportIssueSchema) {}
class ReportedIssueDto extends createZodDto(reportedIssueSchema) {}
class ReporterIssueDto extends createZodDto(reporterIssueSchema) {}
class ReporterMessageInputDto extends createZodDto(reporterMessageInputSchema) {}
class IssueProblemDto extends createZodDto(problemSchema) {}

/** Public, because reporters have no accounts. Doc 14, decisions 265 and 266. */
@ApiTags('Issues')
@ApiNotFoundResponse({ type: IssueProblemDto.Output })
@Controller()
export class ReporterIssuesController {
  constructor(private readonly issues: ReporterIssuesService) {}

  @Post('events/:slug/issues')
  @Public()
  @Throttle(ISSUE_REPORT_LIMIT)
  @ApiHeader({ name: ORDER_TOKEN, required: false })
  @ApiConflictResponse({ type: IssueProblemDto.Output })
  @ZodResponse({ status: 201, type: ReportedIssueDto })
  report(
    @Param('slug') slug: string,
    @Headers(ORDER_TOKEN) orderToken: string | undefined,
    @Body() input: ReportIssueDto,
  ): Promise<ReportedIssue> {
    return this.issues.report(slug, input, orderToken);
  }

  @Get('issues/:reference')
  @Public()
  @Throttle(ISSUE_LINK_LIMIT)
  @Header('Cache-Control', 'no-store')
  @ApiHeader({ name: ISSUE_TOKEN, required: true })
  @ZodResponse({ type: ReporterIssueDto })
  find(
    @Param('reference') reference: string,
    @Headers(ISSUE_TOKEN) token: string | undefined,
  ): Promise<ReporterIssue> {
    return this.issues.find(reference, token);
  }

  @Post('issues/:reference/messages')
  @Public()
  @Throttle(ISSUE_LINK_LIMIT)
  @HttpCode(OK)
  @Header('Cache-Control', 'no-store')
  @ApiHeader({ name: ISSUE_TOKEN, required: true })
  @ApiConflictResponse({ type: IssueProblemDto.Output })
  @ZodResponse({ status: OK, type: ReporterIssueDto })
  reply(
    @Param('reference') reference: string,
    @Headers(ISSUE_TOKEN) token: string | undefined,
    @Body() input: ReporterMessageInputDto,
  ): Promise<ReporterIssue> {
    return this.issues.reply(reference, token, input);
  }
}
