import { roleCan, type EventView } from '@mela/contracts';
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
import { RunningPage } from '../../shared/running-page';
import { usePull } from '../../shared/use-pull';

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
  /** Reads the event itself again, on a pull. */
  onReadEvent: () => Promise<unknown>;
};

function LoadedEvent({
  organizationId,
  event,
  canEdit,
  canRefund,
  places,
  onReadEvent,
}: LoadedEventProps) {
  const router = useRouter();
  const readiness = useQuery({ ...readinessQuery(organizationId, event.id), enabled: canEdit });
  const sales = useQuery(eventSalesQuery(organizationId, event.id));
  const hasRefunds = canRefund && event.status === 'CANCELLED';
  const refundRun = useQuery({ ...refundRunQuery(organizationId, event.id), enabled: hasRefunds });
  const actions = useEventActions(organizationId, event, refundRun.data);
  // Only what the role may read: a refetch would ask even for a query that's turned off.
  const pull = usePull(() =>
    Promise.all([
      onReadEvent(),
      sales.refetch(),
      canEdit ? readiness.refetch() : null,
      hasRefunds ? refundRun.refetch() : null,
    ]),
  );

  return (
    <EventScreen
      {...actions}
      event={event}
      isRefreshing={pull.isRefreshing}
      onPlace={(place) => {
        router.push({ pathname: PLACE_ROUTES[place], params: { eventId: event.id } });
      }}
      onRefresh={pull.onRefresh}
      places={places}
      readiness={readiness.data}
      refundRun={refundRun.data}
      sales={sales.data}
      salesFailed={sales.isError}
    />
  );
}

/** One event's page, from the Events tab (doc 23's M5); its shape until it's read, or why not. */
export default function EventRoute() {
  const t = useTranslations('events');
  const { id } = useLocalSearchParams<{ id: string }>();
  const { organisation } = useActiveOrganisation();
  const event = useQuery({
    ...eventQuery(organisation?.id ?? '', id),
    enabled: organisation !== null,
  });
  const pull = usePull(event.refetch);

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
          onReadEvent={event.refetch}
          organizationId={organisation.id}
          places={RUN_PLACES.filter((place) =>
            roleCan(organisation.role, 'read', PLACE_SUBJECTS[place]),
          )}
        />
      ) : (
        <RunningPage
          failed={event.isError}
          isLoaded={false}
          isRefreshing={pull.isRefreshing}
          onRefresh={pull.onRefresh}
          onRetry={() => {
            void event.refetch();
          }}
          words={{ failed: t('notFound'), retry: t('retry') }}
        >
          {null}
        </RunningPage>
      )}
    </>
  );
}
