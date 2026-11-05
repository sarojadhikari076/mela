import {
  ISSUE_KIND_LABELS,
  ISSUE_KINDS,
  ISSUE_STATUS_LABELS,
  type IssueStatus,
} from '@ticketpulse/contracts';

import type { ListFilter } from '../../shared/data/list-toolbar';

export { ISSUE_KIND_LABELS, ISSUE_STATUS_LABELS };

export const ISSUE_STATUS_COLORS: Record<
  IssueStatus,
  'warning' | 'accent' | 'success' | 'default'
> = {
  OPEN: 'warning',
  IN_PROGRESS: 'accent',
  RESOLVED: 'success',
  CLOSED: 'default',
};

/** With no status chosen, the list shows what's still to do, as the API does. */
export const ISSUE_STATUS_FILTER: ListFilter = {
  param: 'status',
  label: 'Filter by status',
  allLabel: 'Still to do',
  options: [
    { value: 'OPEN', label: 'Open' },
    { value: 'IN_PROGRESS', label: 'In progress' },
    { value: 'RESOLVED', label: 'Resolved' },
    { value: 'CLOSED', label: 'Closed' },
    { value: 'ALL', label: 'Everything' },
  ],
};

export const ISSUE_KIND_FILTER: ListFilter = {
  param: 'kind',
  label: 'Filter by kind',
  allLabel: 'All kinds',
  options: ISSUE_KINDS.map((value) => ({ value, label: ISSUE_KIND_LABELS[value] })),
};

export const ISSUE_SOURCE_LABELS = {
  BUYER: 'Ticket holder',
  PUBLIC: 'From the event page',
  STAFF: 'Logged by the team',
} as const;
