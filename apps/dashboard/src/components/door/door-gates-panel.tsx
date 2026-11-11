'use client';

import { ArrowRightToSquare, Pencil, Plus, Lock } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import type { GateView } from '@mela/contracts';
import { EmptyState, IconButton } from '@mela/ui';
import { useTranslations } from 'next-intl';

import type { MultiSelectOption } from '../../shared/forms/form-multi-select-field';
import { Panel } from '../../shared/panel';

import { namesOf, type Editing } from './door-editing';

export type DoorGatesPanelProps = {
  gates: GateView[];
  tickets: MultiSelectOption[];
  canManage: boolean;
  setEditing: (editing: Editing) => void;
};

export function DoorGatesPanel({ gates, tickets, canManage, setEditing }: DoorGatesPanelProps) {
  const t = useTranslations('door.gates');

  return (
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
            {t('add')}
          </Button>
        )
      }
      description={t('description')}
      title={t('title')}
    >
      {gates.length === 0 ? (
        <EmptyState icon={ArrowRightToSquare} size="sm" title={t('emptyTitle')}>
          {t('emptyHint')}
        </EmptyState>
      ) : (
        <ul className="flex flex-col divide-y divide-separator">
          {gates.map((gate) => (
            <li key={gate.id} className="flex items-center justify-between gap-4 py-3">
              <span className="min-w-0">
                <span className="block font-medium">{gate.name}</span>
                <span className="block text-sm text-muted">
                  {namesOf(gate.ticketTypeIds, tickets, t('everyTicket'))}
                </span>
              </span>
              {canManage && (
                <span className="flex shrink-0 gap-1">
                  <IconButton
                    icon={Pencil}
                    label={t('edit', { name: gate.name })}
                    size="sm"
                    variant="ghost"
                    onPress={() => {
                      setEditing({ kind: 'gate', gate });
                    }}
                  />
                  <IconButton
                    icon={Lock}
                    label={t('close', { name: gate.name })}
                    size="sm"
                    variant="ghost"
                    onPress={() => {
                      setEditing({ kind: 'close-gate', gate });
                    }}
                  />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
