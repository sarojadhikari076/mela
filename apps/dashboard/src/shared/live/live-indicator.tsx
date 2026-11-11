'use client';

import { Tooltip } from '@heroui/react';
import { useTranslations } from 'next-intl';

import type { LiveStatus } from '../../lib/browser/live-connection';

import { useLiveStatus } from './live-provider';

/**
 * Below `sm` the dot stands alone, so its shape carries the state as well as its colour: filled
 * only while live, a ring otherwise.
 */
const DOTS: Record<LiveStatus, string> = {
  connecting: 'border-2 border-muted',
  live: 'bg-success',
  reconnecting: 'border-2 border-warning',
  offline: 'border-2 border-warning',
};

/** Honest about whether figures are moving by themselves, so nobody trusts a stale page. */
export function LiveIndicator() {
  const t = useTranslations('live');
  const status = useLiveStatus();
  const label = t(`${status}.label`);
  const detail = t(`${status}.detail`);
  const dot = DOTS[status];

  return (
    <Tooltip delay={300}>
      <Tooltip.Trigger
        aria-label={`${label}. ${detail}`}
        className="flex h-8 items-center gap-2 rounded-md px-2 text-xs font-medium text-muted outline-none focus-visible:ring-2 focus-visible:ring-focus"
        data-testid="live-indicator"
        data-status={status}
        role="status"
        tabIndex={0}
      >
        <span aria-hidden className="relative flex size-2">
          {status === 'live' && (
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60 motion-reduce:hidden" />
          )}
          <span className={`relative inline-flex size-2 rounded-full ${dot}`} />
        </span>
        <span className="hidden sm:inline">{label}</span>
      </Tooltip.Trigger>
      <Tooltip.Content>{detail}</Tooltip.Content>
    </Tooltip>
  );
}
