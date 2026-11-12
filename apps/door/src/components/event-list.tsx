'use client';

import { ArrowRightFromSquare, ChevronRight } from '@gravity-ui/icons';
import { Button, Heading, Paragraph, Spinner } from '@heroui/react';
import { languageOf } from '@mela/contracts';
import { formatEventStart } from '@mela/i18n';
import { Logo } from '@mela/ui';
import type { ReactNode } from 'react';
import { useLocale, useTranslations } from 'use-intl';

import type { DoorUser, ScannableEvent } from '../lib/use-session';

export type EventListProps = {
  user: DoorUser;
  events: ScannableEvent[] | null;
  problem: 'noSignal' | null;
  onChoose: (event: ScannableEvent) => void;
  onSignOut: () => void;
  /** Scan or sell, for someone who may do both. */
  switcher?: ReactNode;
  /** The events to sell at, shown instead of the events to scan when this person is selling. */
  sellList?: ReactNode;
};

/**
 * Live events this person may scan, or sell at. Door staff only see the ones they've been put on,
 * and a Seller only the ones something was set aside for them at (decision 457).
 */
export function EventList({
  user,
  events,
  problem,
  onChoose,
  onSignOut,
  switcher,
  sellList,
}: EventListProps) {
  const isSelling = sellList !== undefined;
  const t = useTranslations('events');
  const language = languageOf(useLocale());

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 p-4" id="main">
      <header className="flex items-center justify-between gap-4 pt-2">
        <Logo />
        <Button size="sm" variant="ghost" onPress={onSignOut}>
          <ArrowRightFromSquare aria-hidden />
          {t('signOut')}
        </Button>
      </header>
      <div className="flex flex-col gap-1">
        <Heading level={1} className="text-2xl font-bold">
          {isSelling ? t('sellHeading') : t('heading')}
        </Heading>
        <Paragraph size="sm" className="text-muted">
          {t('signedInAs', { email: user.email })}
        </Paragraph>
      </div>
      {switcher}
      {sellList}
      {!isSelling && problem !== null && (
        <Paragraph
          size="sm"
          className="rounded-lg bg-warning-soft p-3 text-warning-soft-foreground"
          role="status"
        >
          {t(problem)}
        </Paragraph>
      )}
      {isSelling ? null : events === null ? (
        <Spinner aria-label={t('loading')} />
      ) : events.length === 0 ? (
        <Paragraph className="text-muted">{t('empty')}</Paragraph>
      ) : (
        <ul className="flex flex-col gap-3">
          {events.map((event) => (
            <li key={event.id}>
              <Button
                fullWidth
                className="h-auto min-h-20 justify-between gap-3 p-4 text-left whitespace-normal"
                size="lg"
                variant="secondary"
                onPress={() => {
                  onChoose(event);
                }}
              >
                <span className="flex min-w-0 flex-col">
                  <span className="text-lg font-semibold">{event.name}</span>
                  <span className="text-sm text-muted">
                    {formatEventStart(event.startsAt, { timeZone: event.timezone, language })} ·{' '}
                    {event.venueName}
                  </span>
                  <span className="text-xs text-muted">{event.organizationName}</span>
                </span>
                <ChevronRight aria-hidden className="shrink-0" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
