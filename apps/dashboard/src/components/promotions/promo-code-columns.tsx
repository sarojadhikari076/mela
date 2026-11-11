'use client';

import { Pencil, TrashBin } from '@gravity-ui/icons';
import { Chip, DropdownItem, Label } from '@heroui/react';
import type { PromoCodeView, TicketTypeView } from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import type { useTranslations } from 'next-intl';

import {
  describeDiscount,
  PROMO_STATE_COLORS,
  type PromoLabelWords,
} from '../../lib/labels/promo-labels';
import type { DataColumn } from '../../shared/data/data-grid';
import { RowMenu } from '../../shared/row-menu';

/** The `promotions` messages, from `useTranslations`. */
export type PromotionWords = ReturnType<typeof useTranslations<'promotions'>>;

function appliesTo(code: PromoCodeView, tickets: TicketTypeView[], t: PromotionWords): string {
  const names = tickets.filter(({ id }) => code.ticketTypeIds.includes(id)).map(({ name }) => name);

  return names.length === 0 ? t('everyTicket') : names.join(', ');
}

export type PromoCodeColumnsArgs = {
  tickets: TicketTypeView[];
  canEdit: boolean;
  onEdit: (code: PromoCodeView) => void;
  onRemove: (code: PromoCodeView) => void;
  t: PromotionWords;
  labels: PromoLabelWords;
};

export function promoCodeColumns({
  tickets,
  canEdit,
  onEdit,
  onRemove,
  t,
  labels,
}: PromoCodeColumnsArgs): DataColumn<PromoCodeView>[] {
  return [
    {
      id: 'code',
      header: t('columns.code'),
      isRowHeader: true,
      cell: (code) => (
        <>
          <span className="font-medium">{code.code}</span>
          <span className="block text-xs text-muted">
            {describeDiscount(code, labels)}
            {code.batchName && ` · ${code.batchName}`}
          </span>
        </>
      ),
    },
    {
      id: 'tickets',
      card: 'off',
      header: t('columns.appliesTo'),
      from: 'wide',
      cell: (code) => <span className="whitespace-normal">{appliesTo(code, tickets, t)}</span>,
    },
    {
      id: 'used',
      card: 'meta',
      header: t('columns.used'),
      cell: ({ used, maxUses }) => (
        <span className="tabular-nums">
          {formatCount(used)}
          {maxUses !== null && (
            <span className="text-muted">{t('columns.usedOf', { max: formatCount(maxUses) })}</span>
          )}
        </span>
      ),
    },
    {
      id: 'state',
      card: 'state',
      header: t('columns.status'),
      cell: ({ state }) => (
        <Chip color={PROMO_STATE_COLORS[state]} size="sm" variant="soft">
          {labels(`state.${state}`)}
        </Chip>
      ),
    },
    {
      id: 'actions',
      header: t('columns.actions'),
      isHeaderHidden: true,
      align: 'end',
      cell: (code) =>
        canEdit && (
          <RowMenu
            label={t('rowActions', { code: code.code })}
            disabledKeys={code.used > 0 ? ['delete'] : []}
            onAction={(key) => {
              if (key === 'edit') {
                onEdit(code);
              } else {
                onRemove(code);
              }
            }}
          >
            <DropdownItem id="edit" textValue={t('edit')}>
              <Pencil aria-hidden />
              <Label>{t('edit')}</Label>
            </DropdownItem>
            <DropdownItem id="delete" textValue={t('delete')} variant="danger">
              <TrashBin aria-hidden />
              <Label>{t('delete')}</Label>
            </DropdownItem>
          </RowMenu>
        ),
    },
  ];
}
