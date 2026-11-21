import { roleCan, type EventView } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { EventScreen, RUN_PLACES, type RunPlace } from '../../features/events/event-screen';
import {
  eventQuery,
  eventSalesQuery,
  readinessQuery,
  refundRunQuery,
} from '../../features/events/events-query';
import { useEventActions } from '../../features/events/use-event-actions';
import { useActiveOrganisation } from '../../shared/organisations';

/** What each page that runs an event needs the role to read (doc 08's abilities). */
const PLACE_SUBJECTS = { door: 'Checkin', guests: 'Guest', boxOffice: 'BoxOffice' } as const;

const PLACE_ROUTES = {
  door: '/event-door',
  guests: '/event-guests',
  boxOffice: '/event-box-office',
} as const;

type LoadedEventProps = {
  organizationId: string;
  event: EventView;
  canEdit: boolean;
  canRefund: boolean;
  places: readonly RunPlace[];
};

function LoadedEvent({ organizationId, event, canEdit, canRefund, places }: LoadedEventProps) {
  const router = useRouter();
  const readiness = useQuery({ ...readinessQuery(organizationId, event.id), enabled: canEdit });
  const sales = useQuery(eventSalesQuery(organizationId, event.id));
  const refundRun = useQuery({
    ...refundRunQuery(organizationId, event.id),
    enabled: canRefund && event.status === 'CANCELLED',
  });
  const actions = useEventActions(organizationId, event, refundRun.data);

  return (
    <EventScreen
      {...actions}
      event={event}
      onPlace={(place) => {
        router.push({ pathname: PLACE_ROUTES[place], params: { eventId: event.id } });
      }}
      places={places}
      readiness={readiness.data}
      refundRun={refundRun.data}
      sales={sales.data}
    />
  );
}

/** One event's page, from the Events tab (doc 23's M5). */
export default function EventRoute() {
  const t = useTranslations('events');
  const { id } = useLocalSearchParams<{ id: string }>();
  const { organisation } = useActiveOrganisation();
  const event = useQuery({
    ...eventQuery(organisation?.id ?? '', id),
    enabled: organisation !== null,
  });

  if (!organisation) {
    return null;
  }

  return (
    <>
      {/* The page heads itself with the event's name, so the bar stays quiet. */}
      <Stack.Screen options={{ title: '' }} />
      {event.data ? (
        <LoadedEvent
          canEdit={roleCan(organisation.role, 'write', 'Event')}
          canRefund={roleCan(organisation.role, 'refund', 'Order')}
          event={event.data}
          organizationId={organisation.id}
          places={RUN_PLACES.filter((place) =>
            roleCan(organisation.role, 'read', PLACE_SUBJECTS[place]),
          )}
        />
      ) : (
        event.isError && <Text className="p-6 text-base text-foreground">{t('notFound')}</Text>
      )}
    </>
  );
}
