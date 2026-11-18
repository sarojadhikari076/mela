import { Alert } from '@heroui/react';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { EventHeader } from '../../../../../components/events/event-header';
import { requireEvent, type EventRouteProps } from '../../../../../lib/server/event-route';

export type EventLayoutProps = EventRouteProps & { children: ReactNode };

/** What every page of an event shares: its header and tabs, and a takedown notice when there is one. */
export default async function EventLayout({ params, children }: EventLayoutProps) {
  const { eventSlug } = await params;
  // Each page moves an old link by id on to the address, keeping its own part of the path.
  const { organization, event } = await requireEvent(eventSlug);
  const t = await getTranslations('eventDetail');

  return (
    <div className="flex min-h-full flex-col gap-6 has-data-page-fill:h-full">
      <EventHeader event={event} organization={organization} />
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
      {children}
    </div>
  );
}
