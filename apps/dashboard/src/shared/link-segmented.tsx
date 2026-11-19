'use client';

import { segmentedLinkClasses, type SegmentSize } from '@mela/ui';
import type { Route } from 'next';

import { AppLink } from './app-link';

export type LinkSegment = { href: Route; label: string; isCurrent: boolean };

export type LinkSegmentedProps = {
  label: string;
  segments: readonly LinkSegment[];
  size?: SegmentSize;
};

/**
 * `Segmented` for a choice that lives in the address, such as a list's range (decision 900): the
 * same track and indicator, drawn over links so each choice can be opened, shared and reloaded.
 * A choice over what one page shows is a segmented control; the page's own sections are tabs.
 */
export function LinkSegmented({ label, segments, size = 'md' }: LinkSegmentedProps) {
  const look = segmentedLinkClasses(size);

  return (
    <nav aria-label={label} className="min-w-0 overflow-x-auto">
      <ul className={look.track}>
        {segments.map(({ href, label: segmentLabel, isCurrent }) => (
          <li key={href} className="flex">
            <AppLink
              aria-current={isCurrent ? 'page' : undefined}
              className={`${look.segment} no-underline`}
              data-selected={isCurrent || undefined}
              href={href}
            >
              {isCurrent && <span aria-hidden className={look.indicator} />}
              {segmentLabel}
            </AppLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
