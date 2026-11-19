import { Alert } from '@heroui/react';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { RegisterEventSubject } from '../../../../../components/events/event-actions';
import {
  getEventSubject,
  requireEvent,
  type EventRouteProps,
} from '../../../../../lib/server/event-route';
import { EventSectionHeader } from '../../../../../shared/shell/event-section-header';

export type EventLayoutProps = EventRouteProps & { children: ReactNode };

/**
 * What every page of an event shares: the event handed to the shell for its menu, the takedown
 * notice when there is one, and, in a section of several pages, the section's title with its
 * pages as tabs under it (decision 896). A section of one page starts with its own title; only
 * the overview draws the event's header (decision 890).
 */
export default async function EventLayout({ params, children }: EventLayoutProps) {
  const { eventSlug } = await params;
  // Each page moves an old link by id on to the address, keeping its own part of the path.
  const { organization, event } = await requireEvent(eventSlug);
  const [subject, t] = await Promise.all([
    getEventSubject(organization, event),
    getTranslations('eventDetail'),
  ]);

  return (
    <div className="flex min-h-full flex-col gap-6 has-data-page-fill:h-full">
      <RegisterEventSubject subject={subject} />
      {/* On every page, not only the overview: whichever one staff are on, nobody can buy. */}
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
      <EventSectionHeader canEdit={subject.canEdit} eventSlug={event.slug} />
      {children}
    </div>
  );
}
