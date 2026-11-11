'use client';

import { Archive, ArrowRight, Copy, Pause, Pencil, Play } from '@gravity-ui/icons';
import { DropdownItem, DropdownSection, Header, Label } from '@heroui/react';
import type { CategoryView } from '@mela/contracts';

import type { BoardTicket } from '../../lib/ticket-timing';
import { RowMenu } from '../../shared/row-menu';

export type TicketMenuProps = {
  ticket: BoardTicket;
  otherCategories: readonly CategoryView[];
  onAction: (key: string | number) => void;
};

/** A key of `move:<category id>` moves the ticket there. */
export function TicketMenu({ ticket, otherCategories, onAction }: TicketMenuProps) {
  return (
    <RowMenu label={`${ticket.name} actions`} onAction={onAction}>
      <DropdownSection>
        <DropdownItem id="edit" textValue="Edit">
          <Pencil aria-hidden />
          <Label>Edit</Label>
        </DropdownItem>
        <DropdownItem id="duplicate" textValue="Duplicate">
          <Copy aria-hidden />
          <Label>Duplicate</Label>
        </DropdownItem>
        {ticket.status === 'ACTIVE' && (
          <DropdownItem id="pause" textValue="Pause sales">
            <Pause aria-hidden />
            <Label>Pause sales</Label>
          </DropdownItem>
        )}
        {ticket.status !== 'ACTIVE' && (
          <DropdownItem id="activate" textValue="Make live">
            <Play aria-hidden />
            <Label>Make live</Label>
          </DropdownItem>
        )}
        {ticket.status !== 'ARCHIVED' && (
          <DropdownItem id="archive" textValue="Archive" variant="danger">
            <Archive aria-hidden />
            <Label>Archive</Label>
          </DropdownItem>
        )}
      </DropdownSection>
      {otherCategories.length > 0 ? (
        <DropdownSection>
          <Header>Move to</Header>
          {otherCategories.map(({ id, name }) => (
            <DropdownItem key={id} id={`move:${id}`} textValue={name}>
              <ArrowRight aria-hidden />
              <Label>{name}</Label>
            </DropdownItem>
          ))}
        </DropdownSection>
      ) : null}
    </RowMenu>
  );
}
