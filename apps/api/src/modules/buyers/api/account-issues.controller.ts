import {
  accountIssuesSchema,
  accountReportedIssueSchema,
  reportAccountIssueSchema,
  type AccountIssues,
  type AccountReportedIssue,
} from '@mela/contracts';
import { Body, Controller, Get, Header, Headers, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Authenticated } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { ISSUE_REPORT_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { AccountReports, ReporterIssuesService } from '../../issues/index.js';
import { AccountContacts } from '../application/account-contacts.js';

const ORDER_TOKEN = 'x-order-token';

class AccountIssuesDto extends createZodDto(accountIssuesSchema) {}
class ReportAccountIssueDto extends createZodDto(reportAccountIssueSchema) {}
class AccountReportedIssueDto extends createZodDto(accountReportedIssueSchema) {}

/**
 * Problems a buyer account reports and follows (decision 1049): made signed in, they are the
 * account's, which lists them beside those made with an address it proved. Each opens, and takes
 * replies, on the reporter's own routes with the token it comes with.
 */
@ApiTags('Account')
@ApiCookieAuth()
@ApiProblems('unauthorized')
@Controller('account/issues')
export class AccountIssuesController {
  constructor(
    private readonly contacts: AccountContacts,
    private readonly reports: AccountReports,
    private readonly reporter: ReporterIssuesService,
  ) {}

  @Get()
  @Authenticated()
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: AccountIssuesDto })
  async list(@Session() { user }: UserSession): Promise<AccountIssues> {
    const emails = (await this.contacts.list(user))
      .filter(({ kind }) => kind === 'EMAIL')
      .map(({ value }) => value);

    return { items: await this.reports.listFor({ userId: user.id, emails }) };
  }

  /** As the public form, with the order's token to link the report to it. */
  @Post()
  @Authenticated()
  @Throttle(ISSUE_REPORT_LIMIT)
  @Header('Cache-Control', 'no-store')
  @ApiHeader({ name: ORDER_TOKEN, required: false })
  @ApiProblems('notFound', 'conflict', 'unprocessable')
  @ZodResponse({ status: 201, type: AccountReportedIssueDto })
  report(
    @Session() { user }: UserSession,
    @Headers(ORDER_TOKEN) orderToken: string | undefined,
    @Body() body: ReportAccountIssueDto,
  ): Promise<AccountReportedIssue> {
    return this.reporter.reportForAccount(body, orderToken, user.id);
  }
}
