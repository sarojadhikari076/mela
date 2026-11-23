'use client';

import { ArrowLeft, CloudSlash } from '@gravity-ui/icons';
import { Heading, Paragraph } from '@heroui/react';
import { languageOf } from '@mela/contracts';
import { formatTimeIn } from '@mela/i18n';
import { IconButton } from '@mela/ui';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'use-intl';

/** Older than this, the list on the phone may be behind what other doors have let in. */
const STALE_AFTER_MS = 2 * 60_000;

/** The time now, a minute at a time, so a sync going stale shows without a scan to redraw it. */
function useMinuteClock(): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 30_000);

    return () => {
      clearInterval(timer);
    };
  }, []);

  return now;
}

type SyncStateProps = { isStale: boolean; lastSyncAt: string | null; time: string };

/** Live once the list is on the phone and fresh; the time it was, in amber, once it isn't. */
function SyncState({ isStale, lastSyncAt, time }: SyncStateProps) {
  const t = useTranslations('scanner');

  if (lastSyncAt === null) {
    return <span>{t('connecting')}</span>;
  }

  return isStale ? (
    <span className="text-warning">{t('updatedAt', { time })}</span>
  ) : (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className="size-2 rounded-full bg-success" />
      {t('live')}
    </span>
  );
}

export type ScannerHeaderProps = {
  eventName: string;
  timeZone: string;
  gateName: string | null;
  counts: { admitted: number; total: number } | null;
  isOnline: boolean;
  lastSyncAt: string | null;
  queued: number;
  onBack: () => void;
};

/**
 * One 56px line (decision 795): back, the event and gate with a live dot, and how many are in. A
 * working connection takes no row of its own; only no signal does, in amber, because then the
 * phone is deciding alone.
 */
export function ScannerHeader(props: ScannerHeaderProps) {
  const { eventName, timeZone, gateName, counts, isOnline, lastSyncAt, queued, onBack } = props;
  const t = useTranslations('scanner');
  const language = languageOf(useLocale());
  const now = useMinuteClock();
  const isStale = lastSyncAt !== null && now - Date.parse(lastSyncAt) > STALE_AFTER_MS;
  const time = lastSyncAt === null ? '' : formatTimeIn(lastSyncAt, { timeZone, language });

  return (
    <>
      <header className="flex h-14 shrink-0 items-center gap-1 px-1">
        <IconButton
          icon={ArrowLeft}
          iconClassName="size-6"
          label={t('chooseAnother')}
          size="lg"
          variant="ghost"
          onPress={onBack}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          {/* eslint-disable-next-line no-restricted-syntax -- the scanner's bar title, sized to the bar beside its back button, not a page's (decision 1064). */}
          <Heading level={1} className="truncate text-base font-semibold">
            {eventName}
          </Heading>
          <Paragraph
            size="xs"
            className="flex items-center gap-1.5 truncate text-muted"
            role="status"
          >
            {gateName && (
              <>
                <span className="truncate">{gateName}</span>
                <span aria-hidden>·</span>
              </>
            )}
            {isOnline && <SyncState isStale={isStale} lastSyncAt={lastSyncAt} time={time} />}
          </Paragraph>
        </div>
        {counts && (
          <Paragraph className="shrink-0 pr-3 text-lg font-semibold tabular-nums">
            <span className="sr-only">{t('letInSoFar')}</span>
            {t('headerCount', counts)}
          </Paragraph>
        )}
      </header>
      {!isOnline && (
        <Paragraph
          className="flex items-center justify-center gap-2 bg-warning px-3 py-1.5 text-center text-sm text-warning-foreground"
          role="status"
        >
          <CloudSlash aria-hidden />
          {queued > 0 ? t('offlineQueued', { count: queued }) : t('offline')}
        </Paragraph>
      )}
    </>
  );
}
