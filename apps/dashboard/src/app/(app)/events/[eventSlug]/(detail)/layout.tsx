import { Alert, Chip, Paragraph } from '@heroui/react';
import { roleCan } from '@mela/contracts';
import { eventWhen } from '@mela/i18n';
import { EventDateText } from '@mela/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { EventHeaderActions } from '../../../../../components/events/event-header-actions';
import { EventTabs } from '../../../../../components/events/event-tabs';
import { eventStatusChip, LISTING_COLORS } from '../../../../../lib/labels/event-status';
import { requireEvent, type EventRouteProps } from '../../../../../lib/server/event-route';
import { getEventReadiness } from '../../../../../lib/server/session';
import { EventArtwork } from '../../../../../shared/event-artwork';
import { PageHeader } from '../../../../../shared/shell/page-header';

export type EventLayoutProps = EventRouteProps & { children: ReactNode };

export default async function EventLayout({ params, children }: EventLayoutProps) {
  const { eventSlug } = await params;
  // Each page moves an old link by id on to the address, keeping its own part of the path.
  const { organization, event } = await requireEvent(eventSlug);

  const [readiness, language, labels, t] = await Promise.all([
    getEventReadiness(organization.id, event.id),
    getLocale(),
    getTranslations('eventLabels'),
    getTranslations('eventDetail'),
  ]);
  const starts = eventWhen(event.startsAt, { timeZone: event.timezone, language });
  const chip = eventStatusChip(event, labels);
  const canEdit = roleCan(organization.role, 'write', 'Event');

  return (
    <div className="flex min-h-full flex-col gap-6 has-data-page-fill:h-full">
      {/*
        No wrapping on a phone, where the actions are one `⋯` button: wrapped, it would take a
        whole row of a screen that has none to spare, for 44px of control. The title block
        shrinks instead and the menu sits beside it. From `lg` the actions are three buttons and
        a menu, so the row is allowed to wrap again rather than squeeze a long event name.
      */}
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
          organizationId={organization.id}
          readiness={readiness}
        />
      </div>
      {event.takedown && (
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{t('takedownTitle')}</Alert.Title>
            <Alert.Description>
              {t('takedownBody', { reason: event.takedown.reason })}
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}
      <div className="lg:hidden">
        <EventTabs canEdit={canEdit} eventSlug={event.slug} />
      </div>
      {children}
    </div>
  );
}
