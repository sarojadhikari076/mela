'use client';

import { ArrowRightFromSquare, ChevronRight } from '@gravity-ui/icons';
import { Button, Heading, Paragraph, Spinner } from '@heroui/react';
import { formatLongDate, formatTime } from '@mela/i18n';
import { Logo } from '@mela/ui';

import type { DoorUser, ScannableEvent } from '../lib/use-session';

export type EventListProps = {
  user: DoorUser;
  events: ScannableEvent[] | null;
  problem: string | null;
  onChoose: (event: ScannableEvent) => void;
  onSignOut: () => void;
};

/** Live events this person may scan. Door staff only see the ones they've been put on. */
export function EventList({ user, events, problem, onChoose, onSignOut }: EventListProps) {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 p-4" id="main">
      <header className="flex items-center justify-between gap-4 pt-2">
        <Logo />
        <Button size="sm" variant="ghost" onPress={onSignOut}>
          <ArrowRightFromSquare aria-hidden />
          Sign out
        </Button>
      </header>
      <div className="flex flex-col gap-1">
        <Heading level={1} className="text-2xl font-bold">
          Which event are you scanning?
        </Heading>
        <Paragraph size="sm" className="text-muted">
          Signed in as {user.email}
        </Paragraph>
      </div>
      {problem && (
        <Paragraph
          size="sm"
          className="rounded-lg bg-warning-soft p-3 text-warning-soft-foreground"
          role="status"
        >
          {problem}
        </Paragraph>
      )}
      {events === null ? (
        <Spinner aria-label="Loading your events" />
      ) : events.length === 0 ? (
        <Paragraph className="text-muted">
          You haven’t been put on any live event. Ask the organiser to add you on the event’s Door
          page.
        </Paragraph>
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
                    {formatLongDate(event.startsAt, { timeZone: event.timezone })},{' '}
                    {formatTime(event.startsAt, { timeZone: event.timezone })} · {event.venueName}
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
