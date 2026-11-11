'use client';

import { Pencil, Plus, Sliders, TrashBin } from '@gravity-ui/icons';
import {
  Button,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
  Paragraph,
  toast,
} from '@heroui/react';
import { attempt, optionGroupsControllerRemove } from '@mela/api-client';
import {
  OPTION_GROUP_PRESETS,
  type OptionGroupPreset,
  type OptionGroupView,
  type CurrencyCode,
} from '@mela/contracts';
import { ConfirmSheet, EmptyState } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { SectionHeader } from '../../shared/section-header';
import { PageFill } from '../../shared/shell/page-fill';

import { OptionGroupDrawer } from './option-group-drawer';
import { OptionRow } from './option-row';

const IN_USE = 'Some of this option is sold or held, so it can’t be removed.';
const FROM_SCRATCH = 'scratch';

export type AddOptionMenuProps = { onPick: (preset?: OptionGroupPreset) => void };

function AddOptionMenu({ onPick }: AddOptionMenuProps) {
  return (
    <DropdownRoot>
      <Button variant="secondary">
        <Plus aria-hidden />
        Add option
      </Button>
      <DropdownPopover>
        <DropdownMenu
          aria-label="Add option"
          onAction={(key) => {
            onPick(OPTION_GROUP_PRESETS.find(({ label }) => label === key));
          }}
        >
          {[
            ...OPTION_GROUP_PRESETS.map(({ label }) => (
              <DropdownItem key={label} id={label} textValue={label}>
                <Label>{label}</Label>
              </DropdownItem>
            )),
            <DropdownItem key={FROM_SCRATCH} id={FROM_SCRATCH} textValue="Start from scratch">
              <Pencil aria-hidden />
              <Label>Start from scratch</Label>
            </DropdownItem>,
          ]}
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}

export type RemoveDialogProps = {
  group: OptionGroupView;
  onCancel: () => void;
  onConfirm: () => void;
};

function RemoveDialog({ group, onCancel, onConfirm }: RemoveDialogProps) {
  const count = group.ticketTypeIds.length;

  return (
    <ConfirmSheet
      cancel="Cancel"
      confirm={
        <>
          <TrashBin aria-hidden />
          Remove option
        </>
      }
      status="danger"
      title={`Remove ${group.name}?`}
      onClose={onCancel}
      onConfirm={onConfirm}
    >
      <Paragraph size="sm">
        {count === 0
          ? 'Buyers won’t be asked this any more.'
          : `It comes off ${String(count)} ${count === 1 ? 'ticket' : 'tickets'}, and buyers won’t be asked this any more.`}
      </Paragraph>
    </ConfirmSheet>
  );
}

type Panel = { group?: OptionGroupView; preset?: OptionGroupPreset };

export type OptionGroupsManagerProps = {
  organizationId: string;
  eventId: string;
  currency: CurrencyCode;
  groups: OptionGroupView[];
  /** Ticket names by id, to say where each option is asked. */
  ticketNames: Record<string, string>;
  canEdit: boolean;
};

export function OptionGroupsManager({
  organizationId,
  eventId,
  currency,
  groups,
  ticketNames,
  canEdit,
}: OptionGroupsManagerProps) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [removing, setRemoving] = useState<OptionGroupView | null>(null);
  const names = new Map(Object.entries(ticketNames));

  async function remove(group: OptionGroupView) {
    setRemoving(null);

    const result = await attempt(() =>
      optionGroupsControllerRemove({
        client: browserApi,
        path: { orgId: organizationId, eventId, groupId: group.id },
      }),
    );

    if (result.ok) {
      toast.success('Option removed');
      router.refresh();
    } else {
      toast.danger(result.code === 'POOL_CAPACITY_TOO_LOW' ? IN_USE : result.message);
    }
  }

  return (
    <PageFill aria-label="Options" role="region">
      <SectionHeader
        action={
          canEdit &&
          groups.length > 0 && (
            <AddOptionMenu
              onPick={(preset) => {
                setPanel({ preset });
              }}
            />
          )
        }
        description="What you ask buyers, like a size or access needs. Create an option once, then pick it on each ticket that needs it."
        title="Options"
      />

      {groups.length === 0 ? (
        <EmptyState
          isFill
          headingLevel="h3"
          icon={Sliders}
          title="No options yet"
          action={
            canEdit && (
              <>
                {OPTION_GROUP_PRESETS.map((preset) => (
                  <Button
                    key={preset.label}
                    variant="secondary"
                    onPress={() => {
                      setPanel({ preset });
                    }}
                  >
                    {preset.label}
                  </Button>
                ))}
                <Button
                  variant="ghost"
                  onPress={() => {
                    setPanel({});
                  }}
                >
                  <Pencil aria-hidden />
                  Start from scratch
                </Button>
              </>
            )
          }
        >
          {canEdit
            ? 'Start from a common one, and change it to suit your event.'
            : 'Options that buyers are asked will show here.'}
        </EmptyState>
      ) : (
        // The title and its action stay put and only the list scrolls, as the ticket board does.
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <ul className="flex flex-col divide-y divide-separator rounded-lg border border-border">
            {groups.map((group) => (
              <OptionRow
                key={group.id}
                canEdit={canEdit}
                group={group}
                ticketNames={names}
                onEdit={() => {
                  setPanel({ group });
                }}
                onRemove={() => {
                  setRemoving(group);
                }}
              />
            ))}
          </ul>
        </div>
      )}

      {panel && (
        <OptionGroupDrawer
          currency={currency}
          organizationId={organizationId}
          eventId={eventId}
          group={panel.group}
          preset={panel.preset}
          onClose={() => {
            setPanel(null);
          }}
        />
      )}
      {removing && (
        <RemoveDialog
          group={removing}
          onCancel={() => {
            setRemoving(null);
          }}
          onConfirm={() => void remove(removing)}
        />
      )}
    </PageFill>
  );
}
