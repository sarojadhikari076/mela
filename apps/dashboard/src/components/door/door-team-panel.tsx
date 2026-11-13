'use client';

import { Pencil, Persons, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Chip, DropdownItem, Label } from '@heroui/react';
import type { EventStaffList, GateView } from '@mela/contracts';
import { Breakable, EmptyState } from '@mela/ui';
import { useTranslations } from 'next-intl';

import type { MultiSelectOption } from '../../shared/forms/form-multi-select-field';
import { Panel } from '../../shared/panel';
import { RowMenu } from '../../shared/row-menu';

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
  const t = useTranslations('door.team');
  const roles = useTranslations('roles');

  const canChangeGates = (person: RoleHolder) => person.role === 'door_staff' && gates.length > 0;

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
          {t('add')}
        </Button>
      }
      description={t('description')}
      title={t('title')}
    >
      {staff.items.length === 0 ? (
        <EmptyState icon={Persons} size="sm" title={t('emptyTitle')}>
          {t('emptyHint')}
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
                    ? namesOf(person.gateIds, gateOptions, t('anyGate'))
                    : roles(person.role)}
                </Chip>
                {(canChangeGates(person) || canChange(person)) && (
                  <RowMenu
                    label={t('actions', { name: person.name })}
                    onAction={(key) => {
                      setEditing({ kind: key === 'gates' ? 'staff' : 'remove-staff', person });
                    }}
                  >
                    {canChangeGates(person) ? (
                      <DropdownItem id="gates" textValue={t('changeGatesItem')}>
                        <Pencil aria-hidden />
                        <Label>{t('changeGatesItem')}</Label>
                      </DropdownItem>
                    ) : null}
                    {canChange(person) ? (
                      <DropdownItem id="remove" textValue={t('removeItem')} variant="danger">
                        <TrashBin aria-hidden />
                        <Label>{t('removeItem')}</Label>
                      </DropdownItem>
                    ) : null}
                  </RowMenu>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
