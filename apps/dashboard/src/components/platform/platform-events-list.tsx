'use client';

import { Chip, Paragraph } from '@heroui/react';
import type { PlatformEvent } from '@ticketpulse/contracts';
import { formatMoney } from '@ticketpulse/i18n';

import { DISCOVERY_COLORS, DISCOVERY_LABELS } from '../../lib/labels/platform-labels';

import { EventActions } from './platform-actions';

export type PlatformEventsListProps = {
  events: (PlatformEvent & { when: string })[];
  canAct: boolean;
  webUrl: string;
};

/** One organisation's events, on its page, each with the same actions as the Events list. */
export function PlatformEventsList({ events, canAct, webUrl }: PlatformEventsListProps) {
  if (events.length === 0) {
    return (
      <Paragraph size="sm" className="text-muted">
        No events yet.
      </Paragraph>
    );
  }

  return (
    <ul className="flex flex-col divide-y divide-separator">
      {events.map((event) => (
        <li key={event.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{event.name}</span>
              {event.takenDownAt && (
                <Chip color="danger" size="sm" variant="soft">
                  Taken down
                </Chip>
              )}
            </span>
            <span className="text-xs text-muted">
              {event.when} · <span className="capitalize">{event.status.toLowerCase()}</span>
              {event.takedownReason && ` · “${event.takedownReason}”`}
            </span>
          </span>
          <Chip color={DISCOVERY_COLORS[event.discovery]} size="sm" variant="soft">
            {DISCOVERY_LABELS[event.discovery]}
          </Chip>
          <span className="w-24 text-end tabular-nums">{formatMoney(event.gross)}</span>
          <EventActions canAct={canAct} event={event} webUrl={webUrl} />
        </li>
      ))}
    </ul>
  );
}
