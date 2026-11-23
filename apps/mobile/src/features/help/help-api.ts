import {
  accountIssuesControllerList,
  accountIssuesControllerReport,
  attempt,
  complaintsControllerSubmit,
  reporterIssuesControllerFind,
  reporterIssuesControllerReply,
  reporterIssuesControllerReport,
} from '@mela/api-client';
import {
  accountIssuesSchema,
  accountReportedIssueSchema,
  complaintReceiptSchema,
  reportedIssueSchema,
  reporterIssueSchema,
  type CreateComplaint,
  type ReportAccountIssueInput,
  type ReporterIssue,
} from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../../shared/session';

/** Thrown when the API refuses a report's token: it was replaced, or it never opened this one. */
export class ReportRefused extends Error {
  override readonly name = 'ReportRefused';
}

/** The account's reports, newest activity first, each with the token that opens it (1049). */
export const accountIssuesQuery = queryOptions({
  queryKey: ['account', 'issues'],
  queryFn: async () => {
    const { data } = await accountIssuesControllerList({ client: api, throwOnError: true });

    return accountIssuesSchema.parse(data).items;
  },
});

/** One report as its reporter sees it, opened by its token: no team notes, nothing else. */
export function reporterIssueQuery(reference: string, token: string) {
  return queryOptions({
    queryKey: ['issue', reference],
    queryFn: async (): Promise<ReporterIssue> => {
      const { data, response } = await reporterIssuesControllerFind({
        client: api,
        path: { reference },
        headers: { 'x-issue-token': token },
      });

      // Only the server refusing means the token is wrong. No answer says nothing about it.
      if (response !== undefined && response.status >= 400 && response.status < 500) {
        throw new ReportRefused();
      }

      if (!response?.ok) {
        throw new Error(`The report answered ${String(response?.status ?? 'nothing')}`);
      }

      return reporterIssueSchema.parse(data);
    },
    enabled: token !== '',
  });
}

/** Signed in: the report is the account's, and opens at once with the token it comes back with. */
export function reportAsAccount(body: ReportAccountIssueInput, orderToken: string) {
  return attempt(async () => {
    const result = await accountIssuesControllerReport({
      client: api,
      body,
      headers: { 'x-order-token': orderToken },
    });

    return { ...result, data: result.data && accountReportedIssueSchema.parse(result.data) };
  });
}

/** Signed out: the public form's, followed from the link emailed to the address it gives. */
export function reportAsGuest({ slug, ...body }: ReportAccountIssueInput, orderToken: string) {
  return attempt(async () => {
    const result = await reporterIssuesControllerReport({
      client: api,
      path: { slug },
      body: { ...body, website: '' },
      headers: { 'x-order-token': orderToken },
    });

    return { ...result, data: result.data && reportedIssueSchema.parse(result.data) };
  });
}

/** The reporter's answer to the team, which reopens a resolved report. */
export function replyToReport(reference: string, token: string, body: string) {
  return attempt(async () => {
    const result = await reporterIssuesControllerReply({
      client: api,
      path: { reference },
      body: { body },
      headers: { 'x-issue-token': token },
    });

    return { ...result, data: result.data && reporterIssueSchema.parse(result.data) };
  });
}

/** A complaint to Mela itself (decision 501), answered within its fifteen days. */
export function complain(body: Omit<CreateComplaint, 'website'>) {
  return attempt(async () => {
    const result = await complaintsControllerSubmit({
      client: api,
      body: { ...body, website: '' },
    });

    return { ...result, data: result.data && complaintReceiptSchema.parse(result.data) };
  });
}
