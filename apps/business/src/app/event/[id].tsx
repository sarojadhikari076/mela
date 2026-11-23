import { DEFAULT_LANGUAGE, roleCan, type EventView, type OrganizationRole } from '@mela/contracts';
import { usePull } from '@mela/native/pull';
import { TypedConfirm } from '@mela/native/ui/typed-confirm';
import { useQuery } from '@tanstack/react-query';
import { openURL } from 'expo-linking';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useLocale, useTranslations } from 'use-intl';

import {
  EventSetupRows,
  SETUP_PLACES,
  type SetupPlace,
} from '../../features/event-setup/event-setup-rows';
import { EventScreen, RUN_PLACES, type RunPlace } from '../../features/events/event-screen';
import {
  eventQuery,
  eventSalesQuery,
  readinessQuery,
  refundRunQuery,
} from '../../features/events/events-query';
import { useEventActions } from '../../features/events/use-event-actions';
import { WEB_URL } from '../../lib/config';
import { useActiveOrganisation } from '../../shared/organisations';
import { RunningPage } from '../../shared/running-page';

/** What each page that runs an event needs the role to read (doc 08's abilities). */
const PLACE_SUBJECTS = {
  door: 'Checkin',
  attendees: 'Order',
  guests: 'Guest',
  boxOffice: 'BoxOffice',
  issues: 'Issue',
} as const;

const PLACE_ROUTES = {
  door: '/event-door',
  guests: '/event-guests',
  boxOffice: '/event-box-office',
  attendees: '/event-attendees',
  issues: '/event-issues',
} as const;

const SETUP_ROUTES = {
  tickets: '/event-tickets',
  options: '/event-options',
  capacity: '/event-capacity',
  promotions: '/event-promotions',
  settings: '/event-settings',
} as const;

/**
 * The pages that set an event up, for a role that can change it (decision 1023): none once it's
 * cancelled or archived, promo codes for a role that can read them, and its public page once it's
 * on sale, since a draft has none.
 */
function setupPlacesFor(role: OrganizationRole, event: EventView): SetupPlace[] {
  if (!roleCan(role, 'write', 'Event') || !['DRAFT', 'PUBLISHED'].includes(event.status)) {
    return [];
  }

  return SETUP_PLACES.filter(
    (place) =>
      (place !== 'promotions' || roleCan(role, 'read', 'PromoCode')) &&
      (place !== 'preview' || event.status === 'PUBLISHED'),
  );
}

type LoadedEventProps = {
  organizationId: string;
  event: EventView;
  canEdit: boolean;
  canRefund: boolean;
  places: readonly RunPlace[];
  setupPlaces: readonly SetupPlace[];
  /** Reads the event itself again, on a pull. */
  onReadEvent: () => Promise<unknown>;
};

function LoadedEvent({
  organizationId,
  event,
  canEdit,
  canRefund,
  places,
  setupPlaces,
  onReadEvent,
}: LoadedEventProps) {
  const router = useRouter();
  const locale = useLocale();
  const readiness = useQuery({ ...readinessQuery(organizationId, event.id), enabled: canEdit });
  const sales = useQuery(eventSalesQuery(organizationId, event.id));
  const hasRefunds = canRefund && event.status === 'CANCELLED';
  const refundRun = useQuery({ ...refundRunQuery(organizationId, event.id), enabled: hasRefunds });
  const { cancelDialog, ...actions } = useEventActions(organizationId, event, refundRun.data);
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
    <>
      <TypedConfirm {...cancelDialog} />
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
        setup={
          setupPlaces.length > 0 && (
            <EventSetupRows
              onPlace={(place) => {
                if (place === 'preview') {
                  // English at the web's plain addresses, Nepali under `/ne` (decision 440).
                  const prefix = locale === DEFAULT_LANGUAGE ? '' : `/${locale}`;

                  void openURL(`${WEB_URL}${prefix}/e/${event.slug}`);
                } else {
                  router.push({ pathname: SETUP_ROUTES[place], params: { eventId: event.id } });
                }
              }}
              places={setupPlaces}
            />
          )
        }
      />
    </>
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
          setupPlaces={setupPlacesFor(organisation.role, event.data)}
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
