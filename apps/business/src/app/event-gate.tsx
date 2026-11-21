import {
  doorControllerArchiveGate,
  doorControllerCreateGate,
  doorControllerUpdateGate,
} from '@mela/api-client';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import { gatesQuery } from '../features/event-door/door-query';
import { GateForm } from '../features/event-door/gate-form';
import { entryTickets, eventTicketsQuery } from '../shared/event-running';
import { useActiveOrganisation } from '../shared/organisations';
import { ask, useRunningChange } from '../shared/running-change';
import { api } from '../shared/session';
import { SheetPage } from '../shared/sheet-page';

/** A gate added, changed or closed, in a page sheet over the event's door. */
export default function EventGateRoute() {
  const t = useTranslations('eventDoor');
  const { eventId, gateId } = useLocalSearchParams<{ eventId: string; gateId?: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const gates = useQuery({ ...gatesQuery(organizationId, eventId), enabled });
  const tickets = useQuery({ ...eventTicketsQuery(organizationId, eventId), enabled });
  const change = useRunningChange(organizationId, eventId);
  const gate = gates.data?.find(({ id }) => id === gateId) ?? null;
  const path = { orgId: organizationId, eventId };
  const isReady = tickets.data !== undefined && (gateId === undefined || gate !== null);

  return (
    <SheetPage title={gate ? t('gateForm.editTitle', { name: gate.name }) : t('gateForm.addTitle')}>
      {isReady && (
        <GateForm
          gate={gate}
          isBusy={change.isBusy}
          onClose={() => {
            if (!gate) {
              return;
            }

            ask(
              {
                title: t('closeGate.title', { name: gate.name }),
                body: t('closeGate.body'),
                confirm: t('closeGate.confirm'),
                cancel: t('keep'),
              },
              () => {
                void change.act(
                  () =>
                    doorControllerArchiveGate({ client: api, path: { ...path, gateId: gate.id } }),
                  t('gateForm.closed', { name: gate.name }),
                );
              },
            );
          }}
          onSave={(body) =>
            change.send(
              () =>
                gate
                  ? doorControllerUpdateGate({
                      client: api,
                      path: { ...path, gateId: gate.id },
                      body,
                    })
                  : doorControllerCreateGate({ client: api, path, body }),
              gate
                ? t('gateForm.saved', { name: body.name })
                : t('gateForm.added', { name: body.name }),
            )
          }
          tickets={entryTickets(tickets.data)}
        />
      )}
    </SheetPage>
  );
}
