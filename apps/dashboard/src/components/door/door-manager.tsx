'use client';

import {
  ArrowUpRightFromSquare,
  ArrowRightToSquare,
  Pencil,
  Persons,
  Plus,
  TrashBin,
} from '@gravity-ui/icons';
import { Button, Chip, Label, Link, Paragraph, ProgressBar } from '@heroui/react';
import { attempt, doorControllerArchiveGate, doorControllerRemove } from '@ticketpulse/api-client';
import type {
  EventScopedRole,
  CheckinStats,
  EventStaffList,
  EventStaffView,
  GateView,
} from '@ticketpulse/contracts';
import { ORGANIZATION_ROLE_LABELS } from '@ticketpulse/contracts';
import { formatCount } from '@ticketpulse/i18n';
import { EmptyState } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import type { MultiSelectOption } from '../../shared/forms/form-multi-select-field';
import { Panel } from '../../shared/panel';

import { GateDrawer } from './gate-drawer';
import { StaffDrawer } from './staff-drawer';

/** Anyone on the event's team, when all that matters is which role they hold. */
type RoleHolder = { role: EventScopedRole };

type Editing =
  | { kind: 'gate'; gate: GateView | null }
  | { kind: 'staff'; person: EventStaffView | null }
  | { kind: 'close-gate'; gate: GateView }
  | { kind: 'remove-staff'; person: EventStaffView }
  | null;

function namesOf(ids: readonly string[], options: readonly MultiSelectOption[], none: string) {
  const names = options.filter(({ value }) => ids.includes(value)).map(({ label }) => label);

  return names.length === 0 ? none : names.join(', ');
}

export type ArrivalsProps = { stats: CheckinStats; gates: GateView[] };

function Arrivals({ stats, gates }: ArrivalsProps) {
  return (
    <div className="flex flex-col gap-4">
      <ProgressBar
        aria-label="Let in so far"
        maxValue={Math.max(stats.total, 1)}
        value={stats.admitted}
      >
        <Label>
          {formatCount(stats.admitted)} of {formatCount(stats.total)} in
        </Label>
        <ProgressBar.Output />
        <ProgressBar.Track>
          <ProgressBar.Fill />
        </ProgressBar.Track>
      </ProgressBar>
      {gates.length > 0 && (
        <dl className="grid gap-2 sm:grid-cols-2">
          {gates.map(({ id, name }) => (
            <div key={id} className="flex justify-between gap-4 text-sm">
              <dt className="text-muted">{name}</dt>
              <dd className="tabular-nums">
                {formatCount(stats.byGate.find(({ gateId }) => gateId === id)?.admitted ?? 0)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {stats.conflicts > 0 && (
        <Paragraph size="sm" className="text-warning">
          {formatCount(stats.conflicts)} offline {stats.conflicts === 1 ? 'scan was' : 'scans were'}{' '}
          of a ticket already used. Each order’s timeline shows where.
        </Paragraph>
      )}
    </div>
  );
}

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

      <Panel
        action={
          canManage && (
            <Button
              size="sm"
              variant="secondary"
              onPress={() => {
                setEditing({ kind: 'gate', gate: null });
              }}
            >
              <Plus aria-hidden />
              Add gate
            </Button>
          )
        }
        description="With no gates, there's one way in and every ticket uses it."
        title="Gates"
      >
        {gates.length === 0 ? (
          <EmptyState icon={ArrowRightToSquare} size="sm" title="One way in">
            Add gates to send tickets to different entrances, and staff to different doors.
          </EmptyState>
        ) : (
          <ul className="flex flex-col divide-y divide-separator">
            {gates.map((gate) => (
              <li key={gate.id} className="flex items-center justify-between gap-4 py-3">
                <span className="min-w-0">
                  <span className="block font-medium">{gate.name}</span>
                  <span className="block text-sm text-muted">
                    {namesOf(gate.ticketTypeIds, tickets, 'Every ticket')}
                  </span>
                </span>
                {canManage && (
                  <span className="flex shrink-0 gap-1">
                    <Button
                      aria-label={`Edit ${gate.name}`}
                      isIconOnly
                      size="sm"
                      variant="ghost"
                      onPress={() => {
                        setEditing({ kind: 'gate', gate });
                      }}
                    >
                      <Pencil aria-hidden />
                    </Button>
                    <Button
                      aria-label={`Close ${gate.name}`}
                      isIconOnly
                      size="sm"
                      variant="ghost"
                      onPress={() => {
                        setEditing({ kind: 'close-gate', gate });
                      }}
                    >
                      <TrashBin aria-hidden />
                    </Button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {staff && (
        <Panel
          action={
            <Button
              size="sm"
              variant="secondary"
              onPress={() => {
                setEditing({ kind: 'staff', person: null });
              }}
            >
              <Plus aria-hidden />
              Add someone
            </Button>
          }
          description="Event managers and door staff only see the events they're added to. Owners, admins and finance see every event."
          title="Event team"
        >
          {staff.items.length === 0 ? (
            <EmptyState icon={Persons} size="sm" title="Nobody yet">
              Add an event manager to run this event, or door staff to scan at it.
            </EmptyState>
          ) : (
            <ul className="flex flex-col divide-y divide-separator">
              {staff.items.map((person) => (
                <li key={person.userId} className="flex items-center justify-between gap-4 py-3">
                  <span className="min-w-0">
                    <span className="block font-medium">{person.name}</span>
                    <span className="block text-sm break-all text-muted">{person.email}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <Chip size="sm" variant="soft">
                      {person.role === 'door_staff'
                        ? namesOf(person.gateIds, gateOptions, 'Any gate')
                        : ORGANIZATION_ROLE_LABELS[person.role]}
                    </Chip>
                    {person.role === 'door_staff' && gates.length > 0 && (
                      <Button
                        aria-label={`Change gates for ${person.name}`}
                        isIconOnly
                        size="sm"
                        variant="ghost"
                        onPress={() => {
                          setEditing({ kind: 'staff', person });
                        }}
                      >
                        <Pencil aria-hidden />
                      </Button>
                    )}
                    {canChange(person) && (
                      <Button
                        aria-label={`Take ${person.name} off this event`}
                        isIconOnly
                        size="sm"
                        variant="ghost"
                        onPress={() => {
                          setEditing({ kind: 'remove-staff', person });
                        }}
                      >
                        <TrashBin aria-hidden />
                      </Button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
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
