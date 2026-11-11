'use client';

import { ArrowUpRightFromSquare } from '@gravity-ui/icons';
import { Link } from '@heroui/react';
import { attempt, doorControllerArchiveGate, doorControllerRemove } from '@mela/api-client';
import type { CheckinStats, EventStaffList, GateView } from '@mela/contracts';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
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
  const t = useTranslations('door');
  const sayProblem = useProblem();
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
              {t('openScanner')}
            </Link>
          )
        }
        description={t('arrivalsHint')}
        title={t('arrivals')}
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
          body={t('closeGate.body')}
          confirm={t('closeGate.confirm')}
          title={t('closeGate.title', { name: editing.gate.name })}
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

            return result.ok ? null : sayProblem(result);
          }}
        />
      )}
      {editing?.kind === 'remove-staff' && (
        <ConfirmDialog
          body={
            editing.person.role === 'door_staff'
              ? t('removeStaff.doorBody')
              : t('removeStaff.managerBody')
          }
          confirm={t('removeStaff.confirm')}
          title={t('removeStaff.title', { name: editing.person.name })}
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

            return result.ok ? null : sayProblem(result);
          }}
        />
      )}
    </div>
  );
}
