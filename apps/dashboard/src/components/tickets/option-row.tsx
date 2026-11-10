'use client';

import { Ellipsis, Pencil, Sliders, TrashBin } from '@gravity-ui/icons';
import {
  Button,
  Chip,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Heading,
  Label,
  Paragraph,
} from '@heroui/react';
import type { OptionGroupView } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';

import { OPTION_SCOPE_BADGES, OPTION_TYPE_BADGES } from '../../lib/labels/ticket-labels';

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

export type OptionRowProps = {
  group: OptionGroupView;
  ticketNames: ReadonlyMap<string, string>;
  canEdit: boolean;
  onEdit: () => void;
  onRemove: () => void;
};

export function OptionRow({ group, ticketNames, canEdit, onEdit, onRemove }: OptionRowProps) {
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
