import type { IssueKind } from '@mela/contracts';
import type { IconName } from '@mela/native/ui/icon';

/** Each kind's mark: a found item is one handed in, so the tray. */
export const KIND_ICONS = {
  LOST_ITEM: 'search',
  FOUND_ITEM: 'inbox',
  SAFETY: 'shield',
  ACCESSIBILITY: 'person',
  TICKETS_ENTRY: 'ticket',
  FACILITIES: 'info',
  OTHER: 'more',
} as const satisfies Record<IssueKind, IconName>;
