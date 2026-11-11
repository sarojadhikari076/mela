'use client';

import { Pencil, TrashBin } from '@gravity-ui/icons';
import { DropdownItem, Label } from '@heroui/react';
import { useTranslations } from 'next-intl';

import { RowMenu } from '../../shared/row-menu';

import type { Column } from './board-columns';

export type ColumnMenuProps = {
  column: Column;
  onAction: (key: string | number) => void;
};

export function ColumnMenu({ column, onAction }: ColumnMenuProps) {
  const t = useTranslations('tickets.column');

  return (
    <RowMenu
      label={t('menu', { name: column.category.name })}
      disabledKeys={column.tickets.length > 0 ? ['remove'] : []}
      onAction={(key) => {
        onAction(key);
      }}
    >
      <DropdownItem id="rename" textValue={t('edit')}>
        <Pencil aria-hidden />
        <Label>{t('edit')}</Label>
      </DropdownItem>
      <DropdownItem id="remove" textValue={t('remove')} variant="danger">
        <TrashBin aria-hidden />
        <Label>{column.tickets.length > 0 ? t('moveFirst') : t('remove')}</Label>
      </DropdownItem>
    </RowMenu>
  );
}
