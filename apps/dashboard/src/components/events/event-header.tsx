import { Heading, Paragraph } from '@heroui/react';
import { eventWhen } from '@mela/i18n';
import { EventDateText, STATUS_TONES, StatusChip } from '@mela/ui';
import { getLocale, getTranslations } from 'next-intl/server';

import type { EventSubject } from '../../lib/event-subject';
import { eventStatusChip } from '../../lib/labels/event-status';
import { EventArtwork } from '../../shared/event-artwork';

import { EventHeaderActions } from './event-header-actions';

export type EventHeaderProps = { subject: EventSubject };

/**
 * The overview's header, and only the overview's (decision 890): the event's artwork, name,
 * state, date and place, with at most one primary and one secondary action. Its other pages
 * start with their own titles, and reach the event from the sidebar and the breadcrumb.
 */
export async function EventHeader({ subject }: EventHeaderProps) {
  const { event } = subject;
  const [labels, language] = await Promise.all([getTranslations('eventLabels'), getLocale()]);
  const starts = eventWhen(event.startsAt, { timeZone: event.timezone, language });
  const chip = eventStatusChip(event, labels);
  const isListing = event.status === 'PUBLISHED' && !event.takedown && event.isListed;

  return (
    <header>
      {/*
       * A grid, so on a phone the date and place take the whole width under the name and the
       * actions, rather than the narrow column beside the actions; from `sm` they sit beside the
       * artwork.
       */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
        <EventArtwork
          className="hidden size-14 shrink-0 rounded-lg p-0 sm:row-span-2 sm:block [&>span]:hidden"
          id={event.id}
          isEager
          imageUrl={event.coverImageUrl}
          name={event.name}
        />
        <Heading
          className="line-clamp-2 min-w-0 font-display text-xl font-semibold tracking-tight text-balance sm:self-end sm:text-2xl"
          level={1}
        >
          {event.name}
        </Heading>
        <div className="sm:row-span-2">
          <EventHeaderActions subject={subject} />
        </div>
        <div className="col-span-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 sm:col-span-1 sm:col-start-2 sm:self-start">
          <StatusChip tone={chip.tone}>{chip.label}</StatusChip>
          {isListing && (
            <StatusChip tone={STATUS_TONES.listing[event.discovery]}>
              {labels(`listing.${event.discovery}`)}
            </StatusChip>
          )}
          <Paragraph size="sm" className="min-w-0 text-pretty text-muted">
            <EventDateText date={starts} /> · {event.venueName}, {event.city}
          </Paragraph>
        </div>
      </div>
    </header>
  );
}
