'use client';

import { Paragraph } from '@heroui/react';
import type { PlatformEvent } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { STATUS_TONES, StatusChip } from '@mela/ui';

import { DISCOVERY_LABELS } from '../../lib/labels/platform-labels';

import { EventActions } from './event-actions';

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
        <li key={event.id} className="flex items-center gap-3 py-2.5 text-sm">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{event.name}</span>
              <StatusChip tone={STATUS_TONES.listing[event.discovery]}>
                {DISCOVERY_LABELS[event.discovery]}
              </StatusChip>
              {event.takenDownAt && <StatusChip tone="problem">Taken down</StatusChip>}
            </span>
            <span className="text-xs text-muted">
              {event.when} · <span className="capitalize">{event.status.toLowerCase()}</span>
              {event.takedownReason && ` · “${event.takedownReason}”`}
            </span>
          </span>
          <span className="shrink-0 text-end tabular-nums sm:w-24">{formatMoney(event.gross)}</span>
          <EventActions canAct={canAct} event={event} webUrl={webUrl} />
        </li>
      ))}
    </ul>
  );
}
