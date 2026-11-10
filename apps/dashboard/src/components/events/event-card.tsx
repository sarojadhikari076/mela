'use client';

import { Ellipsis, Pencil, Receipt, Ticket } from '@gravity-ui/icons';
import {
  Button,
  Card,
  Chip,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
  Paragraph,
} from '@heroui/react';
import type { EventSales, EventView } from '@mela/contracts';
import { formatCount, formatMoney } from '@mela/i18n';
import type { Route } from 'next';

import { eventStatusChip } from '../../lib/labels/event-status';
import { AppLink } from '../../shared/app-link';
import { EventArtwork } from '../../shared/event-artwork';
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

export type StatusChipProps = { event: EventView };

export function StatusChip({ event }: StatusChipProps) {
  const { label, color } = eventStatusChip(event);

  return (
    <Chip color={color} size="sm" variant="soft">
      {label}
    </Chip>
  );
}

export type EventMenuProps = { event: EventRow; canEdit: boolean };

export function EventMenu({ event, canEdit }: EventMenuProps) {
  const router = useProgressRouter();

  return (
    <DropdownRoot>
      <Button isIconOnly aria-label={`${event.name} actions`} size="sm" variant="ghost">
        <Ellipsis aria-hidden />
      </Button>
      <DropdownPopover>
        <DropdownMenu
          aria-label={`${event.name} actions`}
          onAction={(key) => {
            router.push(`/events/${event.slug}/${String(key)}` as Route);
          }}
        >
          {canEdit ? (
            <DropdownItem id="settings" textValue="Edit details">
              <Pencil aria-hidden />
              <Label>Edit details</Label>
            </DropdownItem>
          ) : null}
          <DropdownItem id="tickets" textValue="Manage tickets">
            <Ticket aria-hidden />
            <Label>Manage tickets</Label>
          </DropdownItem>
          <DropdownItem id="orders" textValue="View orders">
            <Receipt aria-hidden />
            <Label>View orders</Label>
          </DropdownItem>
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}

export type SalesLineProps = { sales: EventSales | null };

function SalesLine({ sales }: SalesLineProps) {
  return (
    <Paragraph size="sm" className="text-muted tabular-nums">
      {sales ? (
        <>
          <span className="font-medium text-foreground">{formatCount(sales.items)}</span> sold ·{' '}
          <span className="font-medium text-foreground">{formatMoney(sales.gross)}</span>
        </>
      ) : (
        'No sales yet'
      )}
    </Paragraph>
  );
}

export type EventCardProps = {
  event: EventRow;
  canEdit: boolean;
  showSales: boolean;
};

export function EventCard({ event, canEdit, showSales }: EventCardProps) {
  const { id, name, venueName, city, dayLabel, monthLabel, startsLabel, coverImageUrl } = event;

  return (
    <Card className="group relative gap-0 overflow-hidden p-0 transition-colors hover:bg-surface-secondary">
      <div className="relative">
        <EventArtwork
          className="aspect-[2/1] w-full"
          id={id}
          imageUrl={coverImageUrl}
          name={name}
        />
        <div className="absolute top-3 left-3 flex w-11 flex-col items-center rounded-md bg-background py-1 leading-tight">
          <span className="text-[0.65rem] font-medium text-muted uppercase">{monthLabel}</span>
          <span className="text-base font-semibold tabular-nums">{dayLabel}</span>
        </div>
        <div className="absolute top-3 right-3">
          <StatusChip event={event} />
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
          {showSales ? <SalesLine sales={event.sales} /> : <span />}
          <div className="relative z-10 -my-1">
            <EventMenu canEdit={canEdit} event={event} />
          </div>
        </div>
      </div>
    </Card>
  );
}
