'use client';

import { Bell, CircleExclamation, Clock, Pause, Ticket } from '@gravity-ui/icons';
import {
  BadgeAnchor,
  BadgeLabel,
  BadgeRoot,
  Button,
  EmptyStateRoot,
  Paragraph,
  PopoverContent,
  PopoverDialog,
  PopoverHeading,
  PopoverRoot,
  ScrollShadow,
} from '@heroui/react';
import type { AttentionItem, AttentionKind } from '@ticketpulse/contracts';
import type { Route } from 'next';
import NextLink from 'next/link';
import { useState } from 'react';

import type { NavIcon } from '../../lib/navigation';

const ICONS: Record<AttentionKind, NavIcon> = {
  LOW_STOCK: CircleExclamation,
  SALES_ENDING: Clock,
  SOLD_OUT: Ticket,
  PAUSED: Pause,
};

function describe({ kind, available }: AttentionItem): string {
  switch (kind) {
    case 'LOW_STOCK':
      return `Only ${available.toLocaleString('en-GB')} left`;
    case 'SALES_ENDING':
      return 'Sales end within a week';
    case 'SOLD_OUT':
      return 'Sold out';
    case 'PAUSED':
      return 'Sales are paused';
  }
}

/**
 * Live conditions rather than an inbox, so an alert goes away once it's dealt with. There's no
 * read state to keep, and nothing to dismiss.
 */
export function NotificationsMenu({ items }: { items: AttentionItem[] }) {
  const [isOpen, setIsOpen] = useState(false);
  const label =
    items.length === 0 ? 'Notifications' : `Notifications, ${String(items.length)} need attention`;

  return (
    <PopoverRoot isOpen={isOpen} onOpenChange={setIsOpen}>
      <BadgeAnchor>
        <Button isIconOnly aria-label={label} size="sm" variant="ghost">
          <Bell aria-hidden />
        </Button>
        {items.length > 0 && (
          <BadgeRoot color="danger" size="sm">
            <BadgeLabel>{items.length > 9 ? '9+' : items.length}</BadgeLabel>
          </BadgeRoot>
        )}
      </BadgeAnchor>
      <PopoverContent className="w-80 max-w-[calc(100vw-2rem)]" placement="bottom end">
        <PopoverDialog aria-label="Notifications" className="flex flex-col gap-3 p-3">
          <PopoverHeading className="px-2 pt-1 text-sm font-semibold">
            Needs your attention
          </PopoverHeading>
          {items.length === 0 ? (
            <EmptyStateRoot className="px-2 py-8 text-center">
              <Paragraph size="sm" className="text-muted">
                You&apos;re all caught up.
              </Paragraph>
            </EmptyStateRoot>
          ) : (
            <ScrollShadow hideScrollBar className="flex max-h-96 flex-col gap-1">
              {items.map((item) => {
                const Icon = ICONS[item.kind];

                return (
                  <NextLink
                    key={`${item.kind}-${item.ticketTypeId}`}
                    className="flex items-start gap-3 rounded-xl px-2 py-2.5 outline-none transition-colors hover:bg-default focus-visible:ring-2 focus-visible:ring-focus"
                    href={`/events/${item.eventId}/tickets` as Route}
                    onClick={() => {
                      setIsOpen(false);
                    }}
                  >
                    <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-medium">{item.ticketName}</span>
                      <span className="truncate text-xs text-muted">
                        {describe(item)} · {item.eventName}
                      </span>
                    </span>
                  </NextLink>
                );
              })}
            </ScrollShadow>
          )}
        </PopoverDialog>
      </PopoverContent>
    </PopoverRoot>
  );
}
