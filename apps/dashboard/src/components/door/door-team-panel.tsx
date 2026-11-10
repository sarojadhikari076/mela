'use client';

import { Pencil, Persons, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Chip } from '@heroui/react';
import type { EventStaffList, GateView } from '@mela/contracts';
import { ORGANIZATION_ROLE_LABELS } from '@mela/contracts';
import { Breakable, EmptyState } from '@mela/ui';

import type { MultiSelectOption } from '../../shared/forms/form-multi-select-field';
import { Panel } from '../../shared/panel';

import { namesOf, type Editing, type RoleHolder } from './door-editing';

export type DoorTeamPanelProps = {
  staff: EventStaffList;
  gates: GateView[];
  gateOptions: MultiSelectOption[];
  canChange: (person: RoleHolder) => boolean;
  setEditing: (editing: Editing) => void;
};

export function DoorTeamPanel({
  staff,
  gates,
  gateOptions,
  canChange,
  setEditing,
}: DoorTeamPanelProps) {
  return (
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
                <Breakable className="block text-sm text-muted" value={person.email} />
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
  );
}
