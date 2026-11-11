'use client';

import { Pencil, TrashBin } from '@gravity-ui/icons';
import { DropdownItem, Label } from '@heroui/react';

import { RowMenu } from '../../shared/row-menu';

import type { Column } from './board-columns';

export type ColumnMenuProps = {
  column: Column;
  onAction: (key: string | number) => void;
};

export function ColumnMenu({ column, onAction }: ColumnMenuProps) {
  return (
    <RowMenu
      label={`${column.category.name} options`}
      disabledKeys={column.tickets.length > 0 ? ['remove'] : []}
      onAction={(key) => {
        onAction(key);
      }}
    >
      <DropdownItem id="rename" textValue="Edit category">
        <Pencil aria-hidden />
        <Label>Edit category</Label>
      </DropdownItem>
      <DropdownItem id="remove" textValue="Remove category" variant="danger">
        <TrashBin aria-hidden />
        <Label>
          {column.tickets.length > 0 ? 'Move its tickets to remove' : 'Remove category'}
        </Label>
      </DropdownItem>
    </RowMenu>
  );
}
