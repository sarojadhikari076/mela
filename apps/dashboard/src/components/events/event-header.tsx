import { Heading, Paragraph } from '@heroui/react';
import { roleCan, type EventView, type Membership } from '@mela/contracts';
import { eventWhen } from '@mela/i18n';
import { EventDateText, STATUS_TONES, StatusChip } from '@mela/ui';
import { getLocale, getTranslations } from 'next-intl/server';

import { eventStatusChip } from '../../lib/labels/event-status';
import { getEventChoices } from '../../lib/server/event-directory';
import { getEventReadiness } from '../../lib/server/session';
import { EventArtwork } from '../../shared/event-artwork';

import { EventHeaderActions } from './event-header-actions';
import { EventSwitcher } from './event-switcher';
import { EventTabs } from './event-tabs';

export type EventHeaderProps = { event: EventView; organization: Membership };

/**
 * Every page of an event opens with this: its artwork, name, state, date and place, at most one
 * primary and one secondary action, and its pages as tabs (decision 743).
 */
export async function EventHeader({ event, organization }: EventHeaderProps) {
  const canEdit = roleCan(organization.role, 'write', 'Event');
  const [readiness, choices, labels, language] = await Promise.all([
    getEventReadiness(organization.id, event.id),
    getEventChoices(organization.id).catch(() => []),
    getTranslations('eventLabels'),
    getLocale(),
  ]);
  const starts = eventWhen(event.startsAt, { timeZone: event.timezone, language });
  const chip = eventStatusChip(event, labels);
  const isListing = event.status === 'PUBLISHED' && !event.takedown && event.isListed;

  return (
    <header className="flex flex-col gap-4">
      {/*
       * A grid, so on a phone the date and place take the whole width under the name and the
       * actions, rather than the narrow column beside the actions; from `sm` they sit beside the
       * artwork as before.
       */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
        <EventArtwork
          className="hidden size-14 shrink-0 rounded-lg p-0 sm:row-span-2 sm:block [&>span]:hidden"
          id={event.id}
          isEager
          imageUrl={event.coverImageUrl}
          name={event.name}
        />
        <div className="flex min-w-0 items-center gap-1 sm:self-end">
          <Heading
            className="line-clamp-2 font-display text-xl font-semibold tracking-tight text-balance sm:text-2xl"
            level={1}
          >
            {event.name}
          </Heading>
          <EventSwitcher currentId={event.id} events={choices} />
        </div>
        <div className="sm:row-span-2">
          <EventHeaderActions
            canEdit={canEdit}
            event={event}
            organizationId={organization.id}
            publicUrl={`${process.env.WEB_URL ?? ''}/e/${event.slug}`}
            readiness={readiness}
          />
        </div>
        <div className="col-span-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 sm:col-span-1 sm:col-start-2 sm:self-start">
          <StatusChip tone={chip.tone}>{chip.label}</StatusChip>
          {isListing && (
            <StatusChip tone={STATUS_TONES.listing[event.discovery]}>
              {labels(`listing.${event.discovery}`)}
            </StatusChip>
          )}
          <Paragraph size="sm" className="min-w-0 truncate text-muted">
            <EventDateText date={starts} /> · {event.venueName}, {event.city}
          </Paragraph>
        </div>
      </div>
      <EventTabs canEdit={canEdit} eventSlug={event.slug} />
    </header>
  );
}
