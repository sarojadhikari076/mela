import { Chip, Paragraph } from '@heroui/react';
import type { EventReadiness, EventView } from '@mela/contracts';
import { eventWhen } from '@mela/i18n';
import { EventDateText } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';

import { eventStatusChip, LISTING_COLORS } from '../../lib/labels/event-status';
import { EventArtwork } from '../../shared/event-artwork';
import { PageHeader } from '../../shared/shell/page-header';

import { EventHeaderActions } from './event-header-actions';

export type EventOverviewHeaderProps = {
  event: EventView;
  organizationId: string;
  canEdit: boolean;
  readiness: EventReadiness;
};

/**
 * The event's artwork, name, state, date and place, and what can be done to it, on its overview
 * only. Its other pages give that room to their own content, each under a title of its own.
 */
export function EventOverviewHeader({
  event,
  organizationId,
  canEdit,
  readiness,
}: EventOverviewHeaderProps) {
  const labels = useTranslations('eventLabels');
  const language = useLocale();
  const starts = eventWhen(event.startsAt, { timeZone: event.timezone, language });
  const chip = eventStatusChip(event, labels);

  return (
    /*
      No wrapping on a phone, where the actions are one `⋯` button: wrapped, it would take a
      whole row of a screen that has none to spare, for 44px of control. The title block
      shrinks instead and the menu sits beside it. From `lg` the actions are three buttons and
      a menu, so the row is allowed to wrap again rather than squeeze a long event name.
    */
    <div className="flex flex-nowrap items-start justify-between gap-4 lg:flex-wrap">
      <div className="flex min-w-0 items-center gap-4">
        <EventArtwork
          className="hidden h-16 w-24 shrink-0 rounded-xl sm:block"
          id={event.id}
          imageUrl={event.coverImageUrl}
          name={event.name}
        />
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-3">
            <PageHeader title={event.name} />
            <Chip color={chip.color} size="sm" variant="soft">
              {chip.label}
            </Chip>
            {/* Nothing about listing for an event its organiser hasn't asked to list. */}
            {event.status === 'PUBLISHED' && !event.takedown && event.isListed && (
              <Chip color={LISTING_COLORS[event.discovery]} size="sm" variant="soft">
                {labels(`listing.${event.discovery}`)}
              </Chip>
            )}
          </div>
          <Paragraph className="text-muted">
            <EventDateText date={starts} /> · {event.venueName}, {event.city}
          </Paragraph>
        </div>
      </div>
      <EventHeaderActions
        canEdit={canEdit}
        event={event}
        organizationId={organizationId}
        readiness={readiness}
      />
    </div>
  );
}
