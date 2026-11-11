'use client';

import { Tooltip } from '@heroui/react';

import type { LiveStatus } from '../../lib/browser/live-connection';

import { useLiveStatus } from './live-provider';

/**
 * Below `sm` the dot stands alone, so its shape carries the state as well as its colour: filled
 * only while live, a ring otherwise.
 */
const COPY: Record<LiveStatus, { label: string; detail: string; dot: string }> = {
  connecting: {
    label: 'Connecting',
    detail: 'Joining live updates.',
    dot: 'border-2 border-muted',
  },
  live: {
    label: 'Live',
    detail: 'Sales, refunds and arrivals appear as they happen.',
    dot: 'bg-success',
  },
  reconnecting: {
    label: 'Reconnecting',
    detail: 'Live updates dropped. Pages catch up as soon as they’re back.',
    dot: 'border-2 border-warning',
  },
  offline: {
    label: 'Not live',
    detail: 'Live updates are off. Reload to see the latest figures.',
    dot: 'border-2 border-warning',
  },
};

/** Honest about whether figures are moving by themselves, so nobody trusts a stale page. */
export function LiveIndicator() {
  const status = useLiveStatus();
  const { label, detail, dot } = COPY[status];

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
