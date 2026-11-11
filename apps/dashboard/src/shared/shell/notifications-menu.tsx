'use client';

import { Bell, Flag } from '@gravity-ui/icons';
import {
  BadgeAnchor,
  BadgeLabel,
  BadgeRoot,
  EmptyStateRoot,
  Paragraph,
  PopoverContent,
  PopoverDialog,
  PopoverHeading,
  PopoverRoot,
  ScrollShadow,
} from '@heroui/react';
import type { AttentionItem, IssueCounts } from '@mela/contracts';
import { IconButton } from '@mela/ui';
import NextLink from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import {
  ATTENTION_ICONS,
  attentionHref,
  attentionTitle,
  describeAttention,
} from '../../lib/labels/attention-labels';

/**
 * Live conditions rather than an inbox, so an alert goes away once it's dealt with. There's no
 * read state to keep, and nothing to dismiss.
 */
/** One line for the reports inbox: urgent ones, then ones where the reporter is waiting. */
type NotificationWords = ReturnType<typeof useTranslations<'notifications'>>;

function describeIssues({ urgent, needsReply }: IssueCounts, t: NotificationWords): string | null {
  const parts = [
    urgent > 0 && t('urgent', { count: urgent }),
    needsReply > 0 && t('needsReply', { count: needsReply }),
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(', ') : null;
}

export type NotificationsMenuProps = {
  items: AttentionItem[];
  /** Null for a role that doesn't work reports. */
  issues: IssueCounts | null;
};

export function NotificationsMenu({ items, issues }: NotificationsMenuProps) {
  const t = useTranslations('notifications');
  const attention = useTranslations('attention');
  const [isOpen, setIsOpen] = useState(false);
  const issueLine = issues && describeIssues(issues, t);
  const count = items.length + (issueLine ? 1 : 0);
  const label = t('label', { count });

  return (
    <PopoverRoot isOpen={isOpen} onOpenChange={setIsOpen}>
      <BadgeAnchor>
        <IconButton icon={Bell} label={label} size="sm" variant="ghost" />
        {count > 0 && (
          <BadgeRoot color="danger" size="sm">
            <BadgeLabel>{count > 9 ? '9+' : count}</BadgeLabel>
          </BadgeRoot>
        )}
      </BadgeAnchor>
      <PopoverContent className="w-80 max-w-[calc(100vw-2rem)]" placement="bottom end">
        <PopoverDialog aria-label={t('title')} className="flex flex-col gap-3 p-3">
          <PopoverHeading className="px-2 pt-1 text-sm font-semibold">
            {t('heading')}
          </PopoverHeading>
          {count === 0 ? (
            <EmptyStateRoot className="px-2 py-8 text-center">
              <Paragraph size="sm" className="text-muted">
                {t('caughtUp')}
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
                    <span className="truncate text-sm font-medium">{t('reports')}</span>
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
                    href={attentionHref(item)}
                    onClick={() => {
                      setIsOpen(false);
                    }}
                  >
                    <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-medium">{attentionTitle(item)}</span>
                      <span className="truncate text-xs text-muted">
                        {describeAttention(item, attention)} · {item.eventName}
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
