import type { IssueList } from '@mela/contracts';
import { HOME_TIME_ZONE, formatDateTime } from '@mela/i18n';

/** "Last activity", formatted here so the server and browser agree. */
export function withWhen(page: IssueList) {
  return {
    ...page,
    items: page.items.map((issue) => ({
      ...issue,
      when: formatDateTime(issue.lastActivityAt, { timeZone: HOME_TIME_ZONE }),
    })),
  };
}
