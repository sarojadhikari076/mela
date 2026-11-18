import { ISSUE_KINDS, ISSUE_STATUSES } from '@mela/contracts';
import type { useTranslations } from 'next-intl';

import type { ListFilter } from '../../shared/data/list-toolbar';

/** The `issue` messages, from `useTranslations` or `getTranslations`, which type alike. */
export type IssueWords = ReturnType<typeof useTranslations<'issue'>>;

/** With no status chosen, the list shows what's still to do, as the API does. */
export function issueStatusFilter(t: IssueWords): ListFilter {
  return {
    param: 'status',
    label: t('filter.status'),
    allLabel: t('filter.stillToDo'),
    options: [
      ...ISSUE_STATUSES.map((value) => ({ value, label: t(`status.${value}`) })),
      { value: 'ALL', label: t('filter.everything') },
    ],
  };
}

export function issueKindFilter(t: IssueWords): ListFilter {
  return {
    param: 'kind',
    label: t('filter.kind'),
    allLabel: t('filter.allKinds'),
    options: ISSUE_KINDS.map((value) => ({ value, label: t(`kind.${value}`) })),
  };
}
