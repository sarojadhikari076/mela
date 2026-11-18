'use client';

import { ArrowRightFromSquare, ChevronRight } from '@gravity-ui/icons';
import { Button, Chip, Heading, Paragraph, Spinner } from '@heroui/react';
import { languageOf } from '@mela/contracts';
import { eventStart } from '@mela/i18n';
import { Logo } from '@mela/ui';
import { useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'use-intl';

import type { DoorUser, ScannableEvent } from '../lib/use-session';

import { ModeTabs, type ModeTabsProps } from './mode-switch';

export type EventListProps = {
  user: DoorUser;
  events: ScannableEvent[] | null;
  problem: 'noSignal' | null;
  onChoose: (event: ScannableEvent) => void;
  onSignOut: () => void;
  /** Scan or sell, for someone who may do both: a bar at the bottom, as in the scanner. */
  modes?: Omit<ModeTabsProps, 'children'>;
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
  modes,
  sellList,
}: EventListProps) {
  const isSelling = sellList !== undefined;
  const t = useTranslations('events');
  const content = (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-6 p-4">
      <header className="pt-2">
        <Logo />
      </header>
      <div className="flex flex-col gap-1">
        <Heading level={1} className="text-2xl font-bold">
          {isSelling ? t('sellHeading') : t('heading')}
        </Heading>
        <Paragraph size="sm" className="truncate text-muted">
          {t('signedInAs', { email: user.email })}
        </Paragraph>
      </div>
      {sellList ?? <ScanList events={events} problem={problem} onChoose={onChoose} />}
      {/* At the foot, away from the thumb's way to an event: a mis-tap here costs a sign-in. */}
      <Button fullWidth className="mt-2" variant="tertiary" onPress={onSignOut}>
        <ArrowRightFromSquare aria-hidden />
        {t('signOut')}
      </Button>
    </div>
  );

  return (
    <main className="flex h-dvh flex-col" id="main">
      {modes ? (
        <ModeTabs {...modes}>{content}</ModeTabs>
      ) : (
        <div className="flex-1 overflow-y-auto">{content}</div>
      )}
    </main>
  );
}

type ScanListProps = Pick<EventListProps, 'events' | 'problem' | 'onChoose'>;

/** The day it is somewhere, as 2026-11-18, to compare days in an event's own zone. */
const dayIn = (at: number | string, timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date(at));

/** The events to scan at, or why there are none to show. */
function ScanList({ events, problem, onChoose }: ScanListProps) {
  const t = useTranslations('events');
  const language = languageOf(useLocale());
  // Read once: the list is chosen from in a minute, and Today won't change under the thumb.
  const [now] = useState(() => Date.now());
  const sorted = events?.toSorted((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));

  return (
    <>
      {problem !== null && (
        <Paragraph
          size="sm"
          className="rounded-lg bg-warning-soft p-3 text-warning-soft-foreground"
          role="status"
        >
          {t(problem)}
        </Paragraph>
      )}
      {sorted === undefined ? (
        <Spinner aria-label={t('loading')} />
      ) : sorted.length === 0 ? (
        <div className="flex flex-col gap-1">
          <Paragraph className="font-semibold">{t('empty')}</Paragraph>
          <Paragraph size="sm" className="text-muted">
            {t('emptyBody')}
          </Paragraph>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {sorted.map((event) => (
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
                <span className="flex min-w-0 flex-col items-start gap-0.5">
                  {dayIn(event.startsAt, event.timezone) === dayIn(now, event.timezone) && (
                    <Chip color="success" size="sm">
                      {t('today')}
                    </Chip>
                  )}
                  <span className="text-lg font-semibold text-foreground">{event.name}</span>
                  <span className="text-sm text-muted">
                    {eventStart(event.startsAt, { timeZone: event.timezone, language }).text} ·{' '}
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
    </>
  );
}
