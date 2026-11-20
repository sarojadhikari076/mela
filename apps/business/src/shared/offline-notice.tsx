import { formatDateTimeIn, formatTimeIn } from '@mela/i18n';
import { useIsOnline } from '@mela/native/device';
import { useLocale, useNow, useTimeZone, useTranslations } from 'use-intl';

import { Notice } from './form-parts';

type OfflineNoticeProps = {
  /** When the answers on screen arrived, from the API or as kept on the phone; null if unknown. */
  updatedAt: number | null;
};

/**
 * While the phone has no connection, says so, and that what's on screen is what it last knew, and
 * from when: the time today, the date and time before (doc 23's Offline, decision 994). Nothing
 * while it's online.
 */
export function OfflineNotice({ updatedAt }: OfflineNoticeProps) {
  const t = useTranslations('offline');
  const language = useLocale();
  const timeZone = useTimeZone() ?? 'UTC';
  const now = useNow();
  const isOnline = useIsOnline();

  if (isOnline) {
    return null;
  }

  if (updatedAt === null) {
    return <Notice status="warning" title={t('title')} />;
  }

  const time = isSameDay(updatedAt, now, timeZone)
    ? formatTimeIn(new Date(updatedAt), { timeZone, language })
    : formatDateTimeIn(new Date(updatedAt), { timeZone, language });

  return (
    <Notice status="warning" title={t('title')}>
      {t('since', { time })}
    </Notice>
  );
}

/** Whether two instants fall on the same calendar day where the phone is. */
function isSameDay(one: number | Date, other: number | Date, timeZone: string): boolean {
  const day = new Intl.DateTimeFormat('en-GB', { dateStyle: 'short', timeZone });

  return day.format(one) === day.format(other);
}
