'use client';

import { Ellipsis, Pencil, PersonXmark } from '@gravity-ui/icons';
import {
  Button,
  Chip,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
} from '@heroui/react';
import { fullName, type GuestView } from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { Breakable } from '@mela/ui';

import type { DataColumn } from '../../shared/data/data-grid';

export const STATUS_LABELS: Record<GuestView['status'], string> = {
  ACTIVE: 'On the list',
  REVOKED: 'Revoked',
};

export type GuestActionsMenuProps = {
  guest: GuestView;
  onEdit: (guest: GuestView) => void;
  onRevoke: (guest: GuestView) => void;
};

function GuestActionsMenu({ guest, onEdit, onRevoke }: GuestActionsMenuProps) {
  return (
    <DropdownRoot>
      <Button isIconOnly aria-label={`Actions for ${fullName(guest)}`} size="sm" variant="ghost">
        <Ellipsis aria-hidden />
      </Button>
      <DropdownPopover>
        <DropdownMenu
          aria-label={`Actions for ${fullName(guest)}`}
          disabledKeys={guest.checkedIn > 0 ? ['revoke'] : []}
          onAction={(key) => {
            if (key === 'edit') {
              onEdit(guest);
            } else {
              onRevoke(guest);
            }
          }}
        >
          <DropdownItem id="edit" textValue="Edit">
            <Pencil aria-hidden />
            <Label>Edit</Label>
          </DropdownItem>
          <DropdownItem id="revoke" textValue="Take off the list" variant="danger">
            <PersonXmark aria-hidden />
            <Label>Take off the list</Label>
          </DropdownItem>
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}

export type GuestColumnsArgs = {
  canEdit: boolean;
  onEdit: (guest: GuestView) => void;
  onRevoke: (guest: GuestView) => void;
};

export function guestColumns({
  canEdit,
  onEdit,
  onRevoke,
}: GuestColumnsArgs): DataColumn<GuestView>[] {
  return [
    {
      id: 'name',
      header: 'Guest',
      isRowHeader: true,
      cell: (guest) => (
        <>
          <span className="font-medium">{fullName(guest)}</span>
          {guest.email && (
            <Breakable className="on-card-hidden block text-xs text-muted" value={guest.email} />
          )}
          {guest.note && (
            <span className="block text-xs whitespace-normal text-muted">{guest.note}</span>
          )}
        </>
      ),
    },
    {
      id: 'ticket',
      card: 'meta',
      header: 'Tickets',
      cell: ({ quantity, ticketName }) => (
        <span className="whitespace-normal">
          {quantity} × {ticketName}
        </span>
      ),
    },
    {
      id: 'checkedIn',
      card: 'meta',
      header: 'Arrived',
      from: 'roomy',
      cell: ({ checkedIn, quantity }) => (
        <span className="tabular-nums">
          {formatCount(checkedIn)}
          <span className="text-muted"> of {formatCount(quantity)}</span>
        </span>
      ),
    },
    {
      id: 'source',
      card: 'off',
      header: 'Added',
      from: 'wide',
      cell: ({ importName, isEmailed }) => (
        <span className="text-sm whitespace-normal">
          {importName ?? 'By hand'}
          {isEmailed && <span className="block text-xs text-muted">Emailed</span>}
        </span>
      ),
    },
    {
      id: 'status',
      card: 'state',
      header: 'Status',
      cell: ({ status }) => (
        <Chip color={status === 'ACTIVE' ? 'success' : 'default'} size="sm" variant="soft">
          {STATUS_LABELS[status]}
        </Chip>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      isHeaderHidden: true,
      align: 'end',
      cell: (guest) =>
        canEdit &&
        guest.status === 'ACTIVE' && (
          <GuestActionsMenu guest={guest} onEdit={onEdit} onRevoke={onRevoke} />
        ),
    },
  ];
}
