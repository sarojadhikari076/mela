import { doorControllerAssign, doorControllerRemove } from '@mela/api-client';
import type { EventStaffList, GateView } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import { gatesQuery } from '../features/event-door/door-query';
import type { TeamMember } from '../features/event-door/door-screen';
import { StaffForm } from '../features/event-door/staff-form';
import { assignsManagers, eventStaffQuery } from '../shared/event-running';
import { useActiveOrganisation } from '../shared/organisations';
import { ask, useRunningChange } from '../shared/running-change';
import { api } from '../shared/session';
import { SheetPage } from '../shared/sheet-page';

type LoadedStaffProps = {
  organizationId: string;
  eventId: string;
  staff: EventStaffList;
  gates: GateView[];
  person: TeamMember | null;
  canAssignManagers: boolean;
};

function LoadedStaff({
  organizationId,
  eventId,
  staff,
  gates,
  person,
  canAssignManagers,
}: LoadedStaffProps) {
  const t = useTranslations('eventDoor');
  const change = useRunningChange(organizationId, eventId);
  const path = { orgId: organizationId, eventId };

  const remove = (member: TeamMember) => {
    ask(
      {
        title: t('removeStaff.title', { name: member.name }),
        body:
          member.role === 'door_staff' ? t('removeStaff.doorBody') : t('removeStaff.managerBody'),
        confirm: t('removeStaff.confirm'),
        cancel: t('keep'),
      },
      () => {
        void change.act(
          () => doorControllerRemove({ client: api, path: { ...path, userId: member.userId } }),
          t('staffForm.removed', { name: member.name }),
        );
      },
    );
  };

  return (
    <StaffForm
      candidates={staff.candidates.filter(
        (candidate) =>
          (candidate.role === 'door_staff' || canAssignManagers) &&
          !staff.items.some((member) => member.userId === candidate.userId),
      )}
      gates={gates}
      isBusy={change.isBusy}
      onRemove={() => {
        if (person) {
          remove(person);
        }
      }}
      onSave={(chosen, gateIds) =>
        change.send(
          () =>
            doorControllerAssign({
              client: api,
              path: { ...path, userId: chosen },
              body: { gateIds },
            }),
          person ? t('staffForm.gatesSaved') : t('staffForm.added'),
        )
      }
      person={person}
    />
  );
}

type StaffWords = ReturnType<typeof useTranslations<'eventDoor.staffForm'>>;

/** The sheet's title: whose gates, whose place, or adding someone. */
function titleFor(person: TeamMember | null, t: StaffWords): string {
  if (person === null) {
    return t('addTitle');
  }

  return person.role === 'door_staff' ? t('gatesFor', { name: person.name }) : person.name;
}

/** Someone put on the event, their gates changed, or taken off it, in a page sheet over the door. */
export default function EventStaffRoute() {
  const t = useTranslations('eventDoor.staffForm');
  const { eventId, userId } = useLocalSearchParams<{ eventId: string; userId?: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const staff = useQuery({ ...eventStaffQuery(organizationId, eventId), enabled });
  const gates = useQuery({ ...gatesQuery(organizationId, eventId), enabled });
  const person = staff.data?.items.find((member) => member.userId === userId) ?? null;
  const isReady = staff.data !== undefined && gates.data !== undefined;

  return (
    <SheetPage title={titleFor(person, t)}>
      {isReady && (userId === undefined || person !== null) && (
        <LoadedStaff
          canAssignManagers={assignsManagers(organisation?.role)}
          eventId={eventId}
          gates={gates.data}
          organizationId={organizationId}
          person={person}
          staff={staff.data}
        />
      )}
    </SheetPage>
  );
}
