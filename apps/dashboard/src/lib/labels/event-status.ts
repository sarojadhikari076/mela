import type { EventView } from '@mela/contracts';
import type { useTranslations } from 'next-intl';

/** The `eventLabels` messages, from `useTranslations` or `getTranslations`, which type alike. */
export type EventLabelWords = ReturnType<typeof useTranslations<'eventLabels'>>;

const EVENT_STATUS_COLORS: Record<
  EventView['status'],
  'default' | 'accent' | 'success' | 'danger'
> = {
  DRAFT: 'default',
  PUBLISHED: 'success',
  CANCELLED: 'danger',
  ARCHIVED: 'default',
};

/** A scheduled event is still a draft, but organisers should see it's going to go live. */
export function eventStatusChip(
  { status, publishAt }: Pick<EventView, 'status' | 'publishAt'>,
  t: EventLabelWords,
) {
  return status === 'DRAFT' && publishAt !== null
    ? { label: t('scheduled'), color: 'accent' as const }
    : { label: t(`status.${status}`), color: EVENT_STATUS_COLORS[status] };
}

/** Whether Mela lists it on its own pages. Its link works either way. */
export const LISTING_COLORS = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'default',
} as const satisfies Record<EventView['discovery'], 'warning' | 'success' | 'default'>;
