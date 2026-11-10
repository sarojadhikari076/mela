'use client';

import { Ellipsis, Pencil, TrashBin } from '@gravity-ui/icons';
import {
  Button,
  Chip,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
} from '@heroui/react';
import type { PromoCodeView, TicketTypeView } from '@mela/contracts';
import { formatCount } from '@mela/i18n';

import {
  describeDiscount,
  PROMO_STATE_COLORS,
  PROMO_STATE_LABELS,
} from '../../lib/labels/promo-labels';
import type { DataColumn } from '../../shared/data/data-grid';

function appliesTo(code: PromoCodeView, tickets: TicketTypeView[]): string {
  const names = tickets.filter(({ id }) => code.ticketTypeIds.includes(id)).map(({ name }) => name);

  return names.length === 0 ? 'Every ticket' : names.join(', ');
}

export type PromoCodeColumnsArgs = {
  tickets: TicketTypeView[];
  canEdit: boolean;
  onEdit: (code: PromoCodeView) => void;
  onRemove: (code: PromoCodeView) => void;
};

export function promoCodeColumns({
  tickets,
  canEdit,
  onEdit,
  onRemove,
}: PromoCodeColumnsArgs): DataColumn<PromoCodeView>[] {
  return [
    {
      id: 'code',
      header: 'Code',
      isRowHeader: true,
      cell: (code) => (
        <>
          <span className="font-medium">{code.code}</span>
          <span className="block text-xs text-muted">
            {describeDiscount(code)}
            {code.batchName && ` · ${code.batchName}`}
          </span>
        </>
      ),
    },
    {
      id: 'tickets',
      card: 'off',
      header: 'Applies to',
      from: 'wide',
      cell: (code) => <span className="whitespace-normal">{appliesTo(code, tickets)}</span>,
    },
    {
      id: 'used',
      card: 'meta',
      header: 'Used',
      cell: ({ used, maxUses }) => (
        <span className="tabular-nums">
          {formatCount(used)}
          {maxUses !== null && <span className="text-muted"> of {formatCount(maxUses)}</span>}
        </span>
      ),
    },
    {
      id: 'state',
      card: 'state',
      header: 'Status',
      cell: ({ state }) => (
        <Chip color={PROMO_STATE_COLORS[state]} size="sm" variant="soft">
          {PROMO_STATE_LABELS[state]}
        </Chip>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      isHeaderHidden: true,
      align: 'end',
      cell: (code) =>
        canEdit && (
          <DropdownRoot>
            <Button isIconOnly aria-label={`Actions for ${code.code}`} size="sm" variant="ghost">
              <Ellipsis aria-hidden />
            </Button>
            <DropdownPopover>
              <DropdownMenu
                aria-label={`Actions for ${code.code}`}
                disabledKeys={code.used > 0 ? ['delete'] : []}
                onAction={(key) => {
                  if (key === 'edit') {
                    onEdit(code);
                  } else {
                    onRemove(code);
                  }
                }}
              >
                <DropdownItem id="edit" textValue="Edit">
                  <Pencil aria-hidden />
                  <Label>Edit</Label>
                </DropdownItem>
                <DropdownItem id="delete" textValue="Delete" variant="danger">
                  <TrashBin aria-hidden />
                  <Label>Delete</Label>
                </DropdownItem>
              </DropdownMenu>
            </DropdownPopover>
          </DropdownRoot>
        ),
    },
  ];
}
