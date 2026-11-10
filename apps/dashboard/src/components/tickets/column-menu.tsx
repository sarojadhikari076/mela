'use client';

import { Ellipsis, Pencil, TrashBin } from '@gravity-ui/icons';
import {
  Button,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
} from '@heroui/react';

import type { Column } from './board-columns';

export type ColumnMenuProps = {
  column: Column;
  onAction: (key: string | number) => void;
};

export function ColumnMenu({ column, onAction }: ColumnMenuProps) {
  return (
    <DropdownRoot>
      <Button isIconOnly aria-label={`${column.category.name} options`} size="sm" variant="ghost">
        <Ellipsis aria-hidden />
      </Button>
      <DropdownPopover>
        <DropdownMenu
          aria-label={`${column.category.name} options`}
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
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}
