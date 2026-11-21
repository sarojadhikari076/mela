import { roleCan, type OrganizationRole } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { Stack, useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { arrivalsQuery, gatesQuery } from '../features/event-door/door-query';
import { DoorScreen } from '../features/event-door/door-screen';
import {
  assignsManagers,
  entryTickets,
  eventStaffQuery,
  eventTicketsQuery,
} from '../shared/event-running';
import { useActiveOrganisation } from '../shared/organisations';
import { useIsAppActive, useLive } from '../shared/use-live';
import { usePull } from '../shared/use-pull';

type LoadedDoorProps = { organizationId: string; role: OrganizationRole; eventId: string };

function LoadedDoor({ organizationId, role, eventId }: LoadedDoorProps) {
  const t = useTranslations('eventDoor');
  const router = useRouter();
  const canManage = roleCan(role, 'write', 'Door');
  const arrivals = useQuery(arrivalsQuery(organizationId, eventId));
  const gates = useQuery(gatesQuery(organizationId, eventId));
  const tickets = useQuery(eventTicketsQuery(organizationId, eventId));
  const staff = useQuery({ ...eventStaffQuery(organizationId, eventId), enabled: canManage });
  const isFocused = useIsFocused();
  const isActive = useIsAppActive();
  const live = useLive(organizationId, isFocused && isActive, () => {
    void arrivals.refetch();
  });
  const pull = usePull(() =>
    Promise.all([arrivals.refetch(), gates.refetch(), tickets.refetch(), staff.refetch()]),
  );
  const sheet = (pathname: '/event-gate' | '/event-staff', params: Record<string, string>) => {
    router.push({ pathname, params: { eventId, ...params } });
  };

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <DoorScreen
        arrivals={arrivals.data}
        canChange={(person) => person.role === 'door_staff' || assignsManagers(role)}
        canManage={canManage}
        failed={arrivals.isError || gates.isError}
        gates={gates.data}
        isRefreshing={pull.isRefreshing}
        live={live}
        onAddGate={() => {
          sheet('/event-gate', {});
        }}
        onAddPerson={() => {
          sheet('/event-staff', {});
        }}
        onGate={(gate) => {
          sheet('/event-gate', { gateId: gate.id });
        }}
        onPerson={(person) => {
          sheet('/event-staff', { userId: person.userId });
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void arrivals.refetch();
          void gates.refetch();
        }}
        staff={canManage ? staff.data : null}
        tickets={entryTickets(tickets.data ?? [])}
      />
    </>
  );
}

/**
 * An event's door from the office (doc 23's M5): arrivals, live while it's open, its gates and
 * its team. Gates and people change in sheets over it.
 */
export default function EventDoorRoute() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { organisation } = useActiveOrganisation();

  return (
    organisation && (
      <LoadedDoor eventId={eventId} organizationId={organisation.id} role={organisation.role} />
    )
  );
}
