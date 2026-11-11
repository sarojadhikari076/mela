'use client';

import { Pencil, PersonXmark } from '@gravity-ui/icons';
import { Chip, DropdownItem, Label } from '@heroui/react';
import { fullName, type GuestView } from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { Breakable } from '@mela/ui';
import { useTranslations } from 'next-intl';

import type { DataColumn } from '../../shared/data/data-grid';
import { RowMenu } from '../../shared/row-menu';

/** The `guest` messages, from `useTranslations` or `getTranslations`, which type alike. */
export type GuestWords = ReturnType<typeof useTranslations<'guest'>>;

export type GuestActionsMenuProps = {
  guest: GuestView;
  onEdit: (guest: GuestView) => void;
  onRevoke: (guest: GuestView) => void;
};

function GuestActionsMenu({ guest, onEdit, onRevoke }: GuestActionsMenuProps) {
  const t = useTranslations('guest');

  return (
    <RowMenu
      label={t('actionsFor', { name: fullName(guest) })}
      disabledKeys={guest.checkedIn > 0 ? ['revoke'] : []}
      onAction={(key) => {
        if (key === 'edit') {
          onEdit(guest);
        } else {
          onRevoke(guest);
        }
      }}
    >
      <DropdownItem id="edit" textValue={t('edit')}>
        <Pencil aria-hidden />
        <Label>{t('edit')}</Label>
      </DropdownItem>
      <DropdownItem id="revoke" textValue={t('revoke')} variant="danger">
        <PersonXmark aria-hidden />
        <Label>{t('revoke')}</Label>
      </DropdownItem>
    </RowMenu>
  );
}

export type GuestColumnsArgs = {
  t: GuestWords;
  canEdit: boolean;
  onEdit: (guest: GuestView) => void;
  onRevoke: (guest: GuestView) => void;
};

export function guestColumns({
  t,
  canEdit,
  onEdit,
  onRevoke,
}: GuestColumnsArgs): DataColumn<GuestView>[] {
  return [
    {
      id: 'name',
      header: t('column.guest'),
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
      header: t('column.tickets'),
      cell: ({ quantity, ticketName }) => (
        <span className="whitespace-normal">
          {quantity} × {ticketName}
        </span>
      ),
    },
    {
      id: 'checkedIn',
      card: 'meta',
      header: t('column.arrived'),
      from: 'roomy',
      cell: ({ checkedIn, quantity }) => (
        <span className="tabular-nums">
          {t.rich('arrived', {
            checkedIn: formatCount(checkedIn),
            quantity: formatCount(quantity),
            muted: (words) => <span className="text-muted">{words}</span>,
          })}
        </span>
      ),
    },
    {
      id: 'source',
      card: 'off',
      header: t('column.added'),
      from: 'wide',
      cell: ({ importName, isEmailed }) => (
        <span className="text-sm whitespace-normal">
          {importName ?? t('byHand')}
          {isEmailed && <span className="block text-xs text-muted">{t('emailed')}</span>}
        </span>
      ),
    },
    {
      id: 'status',
      card: 'state',
      header: t('column.status'),
      cell: ({ status }) => (
        <Chip color={status === 'ACTIVE' ? 'success' : 'default'} size="sm" variant="soft">
          {t(`status.${status}`)}
        </Chip>
      ),
    },
    {
      id: 'actions',
      header: t('column.actions'),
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
