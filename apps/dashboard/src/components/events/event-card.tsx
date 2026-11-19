'use client';

import { Pencil, Receipt, Ticket } from '@gravity-ui/icons';
import { Card, DropdownItem, Label, Paragraph } from '@heroui/react';
import type { EventSales, EventView } from '@mela/contracts';
import { formatCount, formatMoney } from '@mela/i18n';
import { StatusChip } from '@mela/ui';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';

import { eventStatusChip } from '../../lib/labels/event-status';
import { AppLink } from '../../shared/app-link';
import { EventArtwork } from '../../shared/event-artwork';
import { RowMenu } from '../../shared/row-menu';
import { useProgressRouter } from '../../shared/use-progress-router';

/** Labels are formatted on the server, because browsers name timezones differently. */
export type EventRow = EventView & {
  startsLabel: string;
  dayLabel: string;
  monthLabel: string;
  /** Null until something sells, or when this member's role can't see sales. */
  sales: EventSales | null;
};

export const eventHref = ({ slug }: EventRow) => `/events/${slug}`;

export type EventStatusChipProps = { event: EventView };

export function EventStatusChip({ event }: EventStatusChipProps) {
  const { label, tone } = eventStatusChip(event, useTranslations('eventLabels'));

  return <StatusChip tone={tone}>{label}</StatusChip>;
}

export type EventMenuProps = { event: EventRow; canEdit: boolean };

export function EventMenu({ event, canEdit }: EventMenuProps) {
  const router = useProgressRouter();
  const t = useTranslations('events.menu');

  return (
    <RowMenu
      label={t('label', { name: event.name })}
      onAction={(key) => {
        router.push(`/events/${event.slug}/${String(key)}` as Route);
      }}
    >
      {canEdit ? (
        <DropdownItem id="settings" textValue={t('edit')}>
          <Pencil aria-hidden />
          <Label>{t('edit')}</Label>
        </DropdownItem>
      ) : null}
      <DropdownItem id="tickets" textValue={t('tickets')}>
        <Ticket aria-hidden />
        <Label>{t('tickets')}</Label>
      </DropdownItem>
      <DropdownItem id="orders" textValue={t('orders')}>
        <Receipt aria-hidden />
        <Label>{t('orders')}</Label>
      </DropdownItem>
    </RowMenu>
  );
}

export type SalesLineProps = { sales: EventSales | null };

function SalesLine({ sales }: SalesLineProps) {
  const t = useTranslations('events');

  return (
    <Paragraph size="sm" className="truncate text-muted tabular-nums">
      {sales
        ? t.rich('salesLine', {
            sold: formatCount(sales.items),
            gross: formatMoney(sales.gross),
            figure: (words) => <span className="font-medium text-foreground">{words}</span>,
          })
        : t('noSales')}
    </Paragraph>
  );
}

export type EventCardProps = {
  event: EventRow;
  canEdit: boolean;
  showSales: boolean;
  /** In the first row of the grid, where its cover is what the page paints first. */
  isEager?: boolean;
};

export function EventCard({ event, canEdit, showSales, isEager }: EventCardProps) {
  const { id, name, venueName, city, dayLabel, monthLabel, startsLabel, coverImageUrl } = event;

  return (
    <Card className="group relative gap-0 overflow-hidden p-0 transition-colors hover:bg-surface-secondary">
      <div className="relative">
        <EventArtwork
          className="aspect-[2/1] w-full"
          id={id}
          imageUrl={coverImageUrl}
          isEager={isEager}
          name={name}
        />
        <div className="absolute top-3 left-3 flex w-11 flex-col items-center rounded-md bg-background py-1 leading-tight">
          <span className="text-[0.65rem] font-medium text-muted uppercase">{monthLabel}</span>
          <span className="text-base font-semibold tabular-nums">{dayLabel}</span>
        </div>
      </div>
      <div className="flex flex-col gap-3 p-4">
        <div className="flex min-w-0 flex-col gap-1">
          {/* The whole card is the target, while this stays the one thing a keyboard stops on. */}
          <AppLink
            prefetchOnHover
            className="truncate font-semibold outline-none after:absolute after:inset-0 focus-visible:underline"
            href={eventHref(event) as Route}
          >
            {name}
          </AppLink>
          <Paragraph size="sm" className="truncate text-muted">
            {startsLabel}
          </Paragraph>
          <Paragraph size="sm" className="truncate text-muted">
            {venueName}, {city}
          </Paragraph>
        </div>
        <div className="flex min-h-8 items-center justify-between gap-2 border-t border-separator pt-3">
          <div className="flex min-w-0 items-center gap-2">
            <EventStatusChip event={event} />
            {showSales && <SalesLine sales={event.sales} />}
          </div>
          <div className="relative z-10 -my-1">
            <EventMenu canEdit={canEdit} event={event} />
          </div>
        </div>
      </div>
    </Card>
  );
}
