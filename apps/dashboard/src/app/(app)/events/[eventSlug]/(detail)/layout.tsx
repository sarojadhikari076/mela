import { Alert } from '@heroui/react';
import { roleCan } from '@mela/contracts';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { EventTabs } from '../../../../../components/events/event-tabs';
import { requireEvent, type EventRouteProps } from '../../../../../lib/server/event-route';

export type EventLayoutProps = EventRouteProps & { children: ReactNode };

/**
 * What every page of an event shares. The event's own header is the overview's, and each other
 * page has a title of its own, so a page under it keeps that height for its content.
 */
export default async function EventLayout({ params, children }: EventLayoutProps) {
  const { eventSlug } = await params;
  // Each page moves an old link by id on to the address, keeping its own part of the path.
  const { organization, event } = await requireEvent(eventSlug);
  const t = await getTranslations('eventDetail');
  const canEdit = roleCan(organization.role, 'write', 'Event');

  return (
    <div className="flex min-h-full flex-col gap-6 has-data-page-fill:h-full">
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
      <div className="lg:hidden">
        <EventTabs canEdit={canEdit} eventSlug={event.slug} />
      </div>
      {children}
    </div>
  );
}
