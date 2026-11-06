'use client';

import { Ellipsis, Pencil, Plus, Sliders, TrashBin } from '@gravity-ui/icons';
import {
  AlertDialogBackdrop,
  AlertDialogBody,
  AlertDialogContainer,
  AlertDialogDialog,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogHeading,
  AlertDialogIcon,
  Button,
  Chip,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Heading,
  Label,
  Paragraph,
  toast,
} from '@heroui/react';
import { attempt, optionGroupsControllerRemove } from '@ticketpulse/api-client';
import {
  OPTION_GROUP_PRESETS,
  type OptionGroupPreset,
  type OptionGroupView,
} from '@ticketpulse/contracts';
import { formatMoney } from '@ticketpulse/i18n';
import { EmptyState } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { OPTION_SCOPE_BADGES, OPTION_TYPE_BADGES } from '../../lib/labels/ticket-labels';
import { PageFill } from '../../shared/shell/page-fill';

import { OptionGroupDrawer } from './option-group-drawer';

const IN_USE = 'Some of this option is sold or held, so it can’t be removed.';
const FROM_SCRATCH = 'scratch';

function describeChoice({ name, priceChange, stock }: OptionGroupView['choices'][number]) {
  const parts = [name];

  if (priceChange.amountMinor > 0) {
    parts.push(`+${formatMoney(priceChange)}`);
  }

  if (stock) {
    parts.push(`(${stock.available.toLocaleString('en-GB')} left)`);
  }

  return parts.join(' ');
}

function askedOn(group: OptionGroupView, ticketNames: ReadonlyMap<string, string>) {
  const names = group.ticketTypeIds.flatMap((id) => ticketNames.get(id) ?? []);

  return names.length === 0 ? 'Not on any ticket yet' : `On ${names.join(', ')}`;
}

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

export type OptionRowProps = {
  group: OptionGroupView;
  ticketNames: ReadonlyMap<string, string>;
  canEdit: boolean;
  onEdit: () => void;
  onRemove: () => void;
};

function OptionRow({ group, ticketNames, canEdit, onEdit, onRemove }: OptionRowProps) {
  const { name, description, type, scope, isRequired, isSensitive, choices } = group;

  return (
    <li className="flex items-start gap-3 p-4" data-testid={`option-${name}`}>
      <Sliders aria-hidden className="mt-0.5 shrink-0 text-muted" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Heading level={3} className="text-sm leading-5 font-semibold break-words">
          {name}
        </Heading>
        {description && (
          <Paragraph size="sm" className="text-muted">
            {description}
          </Paragraph>
        )}
        <div className="flex flex-wrap gap-1">
          <Chip size="sm">{OPTION_TYPE_BADGES[type]}</Chip>
          <Chip size="sm">{OPTION_SCOPE_BADGES[scope]}</Chip>
          <Chip size="sm">{isRequired ? 'Required' : 'Optional'}</Chip>
          {isSensitive && (
            <Chip color="warning" size="sm" variant="soft">
              Health data
            </Chip>
          )}
        </div>
        {choices.length > 0 && (
          <Paragraph size="sm">{choices.map(describeChoice).join(' · ')}</Paragraph>
        )}
        <Paragraph size="sm" className="text-muted">
          {askedOn(group, ticketNames)}
        </Paragraph>
      </div>
      {canEdit && (
        <DropdownRoot>
          <Button isIconOnly aria-label={`${name} actions`} size="sm" variant="ghost">
            <Ellipsis aria-hidden />
          </Button>
          <DropdownPopover>
            <DropdownMenu
              aria-label={`${name} actions`}
              onAction={(key) => {
                if (key === 'edit') {
                  onEdit();
                } else {
                  onRemove();
                }
              }}
            >
              <DropdownItem id="edit" textValue="Edit">
                <Pencil aria-hidden />
                <Label>Edit</Label>
              </DropdownItem>
              <DropdownItem id="remove" textValue="Remove" variant="danger">
                <TrashBin aria-hidden />
                <Label>Remove</Label>
              </DropdownItem>
            </DropdownMenu>
          </DropdownPopover>
        </DropdownRoot>
      )}
    </li>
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
    <AlertDialogBackdrop
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onCancel();
        }
      }}
    >
      <AlertDialogContainer>
        <AlertDialogDialog aria-label={`Remove ${group.name}?`}>
          <AlertDialogHeader>
            <AlertDialogIcon status="danger" />
            <AlertDialogHeading>Remove {group.name}?</AlertDialogHeading>
          </AlertDialogHeader>
          <AlertDialogBody>
            <Paragraph size="sm">
              {count === 0
                ? 'Buyers won’t be asked this any more.'
                : `It comes off ${String(count)} ${count === 1 ? 'ticket' : 'tickets'}, and buyers won’t be asked this any more.`}
            </Paragraph>
          </AlertDialogBody>
          <AlertDialogFooter>
            <Button slot="close" variant="tertiary">
              Cancel
            </Button>
            <Button variant="danger" onPress={onConfirm}>
              <TrashBin aria-hidden />
              Remove option
            </Button>
          </AlertDialogFooter>
        </AlertDialogDialog>
      </AlertDialogContainer>
    </AlertDialogBackdrop>
  );
}

type Panel = { group?: OptionGroupView; preset?: OptionGroupPreset };

export type OptionGroupsManagerProps = {
  organizationId: string;
  eventId: string;
  groups: OptionGroupView[];
  /** Ticket names by id, to say where each option is asked. */
  ticketNames: Record<string, string>;
  canEdit: boolean;
};

export function OptionGroupsManager({
  organizationId,
  eventId,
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Heading level={2} className="text-lg">
            Options
          </Heading>
          <Paragraph size="sm" className="text-muted">
            What you ask buyers, like a size or access needs. Create an option once, then pick it on
            each ticket that needs it.
          </Paragraph>
        </div>
        {canEdit && groups.length > 0 && (
          <AddOptionMenu
            onPick={(preset) => {
              setPanel({ preset });
            }}
          />
        )}
      </div>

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
