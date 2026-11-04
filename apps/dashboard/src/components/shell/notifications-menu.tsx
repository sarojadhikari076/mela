'use client';

import { Bell, Flag } from '@gravity-ui/icons';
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
import type { AttentionItem, IssueCounts } from '@ticketpulse/contracts';
import type { Route } from 'next';
import NextLink from 'next/link';
import { useState } from 'react';

import { ATTENTION_ICONS, describeAttention } from '../../lib/attention-labels';

/**
 * Live conditions rather than an inbox, so an alert goes away once it's dealt with. There's no
 * read state to keep, and nothing to dismiss.
 */
/** One line for the reports inbox: urgent ones, then ones where the reporter is waiting. */
function describeIssues({ urgent, needsReply }: IssueCounts): string | null {
  const parts = [
    urgent > 0 && `${String(urgent)} urgent`,
    needsReply > 0 && `${String(needsReply)} waiting for a reply`,
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(', ') : null;
}

export function NotificationsMenu({
  items,
  issues,
}: {
  items: AttentionItem[];
  /** Null for a role that doesn't work reports. */
  issues: IssueCounts | null;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const issueLine = issues && describeIssues(issues);
  const count = items.length + (issueLine ? 1 : 0);
  const label = count === 0 ? 'Notifications' : `Notifications, ${String(count)} need attention`;

  return (
    <PopoverRoot isOpen={isOpen} onOpenChange={setIsOpen}>
      <BadgeAnchor>
        <Button isIconOnly aria-label={label} size="sm" variant="ghost">
          <Bell aria-hidden />
        </Button>
        {count > 0 && (
          <BadgeRoot color="danger" size="sm">
            <BadgeLabel>{count > 9 ? '9+' : count}</BadgeLabel>
          </BadgeRoot>
        )}
      </BadgeAnchor>
      <PopoverContent className="w-80 max-w-[calc(100vw-2rem)]" placement="bottom end">
        <PopoverDialog aria-label="Notifications" className="flex flex-col gap-3 p-3">
          <PopoverHeading className="px-2 pt-1 text-sm font-semibold">
            Needs your attention
          </PopoverHeading>
          {count === 0 ? (
            <EmptyStateRoot className="px-2 py-8 text-center">
              <Paragraph size="sm" className="text-muted">
                You&apos;re all caught up.
              </Paragraph>
            </EmptyStateRoot>
          ) : (
            <ScrollShadow hideScrollBar className="flex max-h-96 flex-col gap-1">
              {issueLine && (
                <NextLink
                  className="flex items-start gap-3 rounded-xl px-2 py-2.5 outline-none transition-colors hover:bg-default focus-visible:ring-2 focus-visible:ring-focus"
                  href="/issues"
                  onClick={() => {
                    setIsOpen(false);
                  }}
                >
                  <Flag aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium">Attendee reports</span>
                    <span className="truncate text-xs text-muted">{issueLine}</span>
                  </span>
                </NextLink>
              )}
              {items.map((item) => {
                const Icon = ATTENTION_ICONS[item.kind];

                return (
                  <NextLink
                    key={`${item.kind}-${item.ticketTypeId ?? item.eventId}`}
                    className="flex items-start gap-3 rounded-xl px-2 py-2.5 outline-none transition-colors hover:bg-default focus-visible:ring-2 focus-visible:ring-focus"
                    href={
                      `/events/${item.eventSlug}${item.ticketTypeId ? '/tickets' : ''}` as Route
                    }
                    onClick={() => {
                      setIsOpen(false);
                    }}
                  >
                    <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-medium">
                        {item.ticketName ?? item.eventName}
                      </span>
                      <span className="truncate text-xs text-muted">
                        {describeAttention(item)} · {item.eventName}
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
