'use client';

import { Archive, ArrowRight, Copy, Pause, Pencil, Play } from '@gravity-ui/icons';
import { DropdownItem, DropdownSection, Header, Label } from '@heroui/react';
import type { CategoryView } from '@mela/contracts';
import { useTranslations } from 'next-intl';

import type { BoardTicket } from '../../lib/ticket-timing';
import { RowMenu } from '../../shared/row-menu';

export type TicketMenuProps = {
  ticket: BoardTicket;
  otherCategories: readonly CategoryView[];
  onAction: (key: string | number) => void;
};

/** A key of `move:<category id>` moves the ticket there. */
export function TicketMenu({ ticket, otherCategories, onAction }: TicketMenuProps) {
  const t = useTranslations('tickets.menu');

  return (
    <RowMenu label={t('label', { name: ticket.name })} onAction={onAction}>
      <DropdownSection>
        <DropdownItem id="edit" textValue={t('edit')}>
          <Pencil aria-hidden />
          <Label>{t('edit')}</Label>
        </DropdownItem>
        <DropdownItem id="duplicate" textValue={t('duplicate')}>
          <Copy aria-hidden />
          <Label>{t('duplicate')}</Label>
        </DropdownItem>
        {ticket.status === 'ACTIVE' && (
          <DropdownItem id="pause" textValue={t('pause')}>
            <Pause aria-hidden />
            <Label>{t('pause')}</Label>
          </DropdownItem>
        )}
        {ticket.status !== 'ACTIVE' && (
          <DropdownItem id="activate" textValue={t('activate')}>
            <Play aria-hidden />
            <Label>{t('activate')}</Label>
          </DropdownItem>
        )}
        {ticket.status !== 'ARCHIVED' && (
          <DropdownItem id="archive" textValue={t('archive')} variant="danger">
            <Archive aria-hidden />
            <Label>{t('archive')}</Label>
          </DropdownItem>
        )}
      </DropdownSection>
      {otherCategories.length > 0 ? (
        <DropdownSection>
          <Header>{t('moveTo')}</Header>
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
