'use client';

import { PendingWork, usePrefetchIntent } from '@mela/ui';
import NextLink, { useLinkStatus } from 'next/link';
import type { ComponentProps } from 'react';

import { askToLeave, hrefText } from './forms/leave-guard';

/**
 * The house anchor. Every link in the dashboard is built on this one, so the two things a link
 * owes the page are decided in one place rather than remembered at each site.
 *
 * **It reports when it is waiting.** `useLinkStatus` is Next's own pending state for the enclosing
 * `<Link>`, and `Waiting` hands it to the page rail. It is false for a route that was already
 * prefetched, which is exactly right: that navigation is instant and has nothing to report.
 *
 * **It can wait to be wanted before prefetching.** `prefetchOnHover` prefetches when someone
 * points at the link, focuses it or touches it, rather than whenever it scrolls into view.
 * Prefetching an event renders its header, which costs API calls, and a refresh would prefetch
 * every visible link again. Next.js's own pattern for large lists (doc 14, decision 286). It is
 * off by default, because a link in the chrome is worth having ready.
 */

/**
 * Renders nothing, and exists only because `useLinkStatus` has to be called from a descendant of
 * the link it reports on. Being a child rather than a wrapper is what keeps it out of the layout.
 */
function Waiting() {
  const { pending } = useLinkStatus();

  return <PendingWork isPending={pending} />;
}

export type AppLinkProps = Omit<ComponentProps<typeof NextLink>, 'prefetch'> & {
  /** For a row in a long list, such as events in a table or cards on the overview. */
  prefetchOnHover?: boolean;
};

/**
 * **It asks before leaving a form with changes** (decision 840). `onNavigate` runs only for a
 * navigation Next makes itself, so a link opened in a new tab is never stopped.
 */
export function AppLink({ prefetchOnHover = false, children, onNavigate, ...props }: AppLinkProps) {
  return (
    <NextLink
      {...props}
      {...usePrefetchIntent<HTMLAnchorElement>(prefetchOnHover, props)}
      onNavigate={(event) => {
        if (askToLeave(hrefText(props.href))) {
          event.preventDefault();
          return;
        }

        onNavigate?.(event);
      }}
    >
      {children}
      <Waiting />
    </NextLink>
  );
}
