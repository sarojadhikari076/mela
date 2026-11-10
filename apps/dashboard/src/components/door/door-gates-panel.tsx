'use client';

import { ArrowRightToSquare, Pencil, Plus, TrashBin } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import type { GateView } from '@mela/contracts';
import { EmptyState } from '@mela/ui';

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
  );
}
