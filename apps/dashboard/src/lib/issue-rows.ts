import type { IssueList, Language } from '@mela/contracts';
import { formatDateTimeIn } from '@mela/i18n';

type ZoneArgs = { language: Language; timeZone: string };

/** "Last activity", formatted here so the server and browser agree, in the reader's language. */
export function withWhen(page: IssueList, zone: ZoneArgs) {
  return {
    ...page,
    items: page.items.map((issue) => ({
      ...issue,
      when: formatDateTimeIn(issue.lastActivityAt, zone),
    })),
  };
}
