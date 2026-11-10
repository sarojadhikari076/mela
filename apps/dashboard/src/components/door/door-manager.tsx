'use client';

import { ArrowUpRightFromSquare } from '@gravity-ui/icons';
import { Link } from '@heroui/react';
import { attempt, doorControllerArchiveGate, doorControllerRemove } from '@mela/api-client';
import type { CheckinStats, EventStaffList, GateView } from '@mela/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import type { MultiSelectOption } from '../../shared/forms/form-multi-select-field';
import { Panel } from '../../shared/panel';

import { Arrivals } from './door-arrivals';
import type { Editing, RoleHolder } from './door-editing';
import { DoorGatesPanel } from './door-gates-panel';
import { DoorTeamPanel } from './door-team-panel';
import { GateDrawer } from './gate-drawer';
import { StaffDrawer } from './staff-drawer';

export type DoorManagerProps = {
  organizationId: string;
  eventId: string;
  gates: GateView[];
  staff: EventStaffList | null;
  stats: CheckinStats;
  tickets: MultiSelectOption[];
  canManage: boolean;
  canAssignManagers: boolean;
  doorUrl: string;
};

/** The door, from the office: where people come in, who lets them, and how many are in. */
export function DoorManager({
  organizationId,
  eventId,
  gates,
  staff,
  stats,
  tickets,
  canManage,
  canAssignManagers,
  doorUrl,
}: DoorManagerProps) {
  const router = useRouter();
  const [editing, setEditing] = useState<Editing>(null);
  const gateOptions = gates.map(({ id, name }) => ({ value: id, label: name }));
  const path = { orgId: organizationId, eventId };
  const canChange = (person: RoleHolder) => person.role === 'door_staff' || canAssignManagers;

  function saved() {
    setEditing(null);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <Panel
        action={
          doorUrl && (
            <Link
              className="inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
              href={doorUrl}
              rel="noreferrer"
              target="_blank"
            >
              <ArrowUpRightFromSquare aria-hidden />
              Open the scanner
            </Link>
          )
        }
        description="Live, from every scanner that's online."
        title="Arrivals"
      >
        <Arrivals gates={gates} stats={stats} />
      </Panel>

      <DoorGatesPanel
        canManage={canManage}
        gates={gates}
        setEditing={setEditing}
        tickets={tickets}
      />

      {staff && (
        <DoorTeamPanel
          canChange={canChange}
          gateOptions={gateOptions}
          gates={gates}
          setEditing={setEditing}
          staff={staff}
        />
      )}

      {editing?.kind === 'gate' && (
        <GateDrawer
          eventId={eventId}
          gate={editing.gate}
          organizationId={organizationId}
          tickets={tickets}
          onClose={() => {
            setEditing(null);
          }}
          onSaved={saved}
        />
      )}
      {editing?.kind === 'staff' && staff && (
        <StaffDrawer
          candidates={staff.candidates.filter(
            (candidate) =>
              canChange(candidate) &&
              !staff.items.some((person) => person.userId === candidate.userId),
          )}
          eventId={eventId}
          gates={gateOptions}
          organizationId={organizationId}
          person={editing.person}
          onClose={() => {
            setEditing(null);
          }}
          onSaved={saved}
        />
      )}
      {editing?.kind === 'close-gate' && (
        <ConfirmDialog
          body="Scanners stop offering it. Scans already made there keep its name, and anyone assigned only to it can then scan at any gate."
          confirm="Close gate"
          title={`Close ${editing.gate.name}?`}
          onClose={() => {
            setEditing(null);
          }}
          onConfirm={async () => {
            const result = await attempt(() =>
              doorControllerArchiveGate({
                client: browserApi,
                path: { ...path, gateId: editing.gate.id },
              }),
            );

            if (result.ok) {
              router.refresh();
            }

            return result.ok ? null : result.message;
          }}
        />
      )}
      {editing?.kind === 'remove-staff' && (
        <ConfirmDialog
          body={
            editing.person.role === 'door_staff'
              ? 'They stop seeing this event in the scanner the next time it checks in, which it does every 30 seconds when it has signal.'
              : 'They stop seeing this event, its orders and its sales on their next page load.'
          }
          confirm="Take off this event"
          title={`Take ${editing.person.name} off this event?`}
          onClose={() => {
            setEditing(null);
          }}
          onConfirm={async () => {
            const result = await attempt(() =>
              doorControllerRemove({
                client: browserApi,
                path: { ...path, userId: editing.person.userId },
              }),
            );

            if (result.ok) {
              router.refresh();
            }

            return result.ok ? null : result.message;
          }}
        />
      )}
    </div>
  );
}
