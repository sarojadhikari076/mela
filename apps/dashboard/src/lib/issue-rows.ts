import type { IssueList } from '@mela/contracts';
import { formatDateTime } from '@mela/i18n';

/** "Last activity", formatted here so the server and browser agree. */
export function withWhen(page: IssueList) {
  return {
    ...page,
    items: page.items.map((issue) => ({
      ...issue,
      when: formatDateTime(issue.lastActivityAt, { timeZone: 'Europe/London' }),
    })),
  };
}
