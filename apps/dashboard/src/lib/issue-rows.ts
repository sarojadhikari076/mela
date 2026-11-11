import type { IssueList, Language } from '@mela/contracts';
import { formatDateTimeIn } from '@mela/i18n';

/** "Last activity", formatted here so the server and browser agree, in the reader's language. */
export function withWhen(page: IssueList, language: Language) {
  return {
    ...page,
    items: page.items.map((issue) => ({
      ...issue,
      when: formatDateTimeIn(issue.lastActivityAt, { language }),
    })),
  };
}
