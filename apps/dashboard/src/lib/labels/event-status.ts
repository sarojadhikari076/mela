import type { EventView } from '@mela/contracts';
import { STATUS_TONES, type StatusTone } from '@mela/ui';
import type { useTranslations } from 'next-intl';

/** The `eventLabels` messages, from `useTranslations` or `getTranslations`, which type alike. */
export type EventLabelWords = ReturnType<typeof useTranslations<'eventLabels'>>;

/** A draft with a publish time reads "Scheduled", so organisers see it is going to go live. */
export function eventStatusChip(
  { status, publishAt }: Pick<EventView, 'status' | 'publishAt'>,
  t: EventLabelWords,
): { label: string; tone: StatusTone } {
  return status === 'DRAFT' && publishAt !== null
    ? { label: t('scheduled'), tone: STATUS_TONES.event.SCHEDULED }
    : { label: t(`status.${status}`), tone: STATUS_TONES.event[status] };
}
