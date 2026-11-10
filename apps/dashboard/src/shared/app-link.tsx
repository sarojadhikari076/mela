'use client';

import { PendingWork } from '@mela/ui';
import NextLink, { useLinkStatus } from 'next/link';
import { useState, type ComponentProps } from 'react';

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

export function AppLink({
  prefetchOnHover = false,
  children,
  onFocus,
  onMouseEnter,
  onTouchStart,
  ...props
}: AppLinkProps) {
  const [isWanted, setIsWanted] = useState(false);
  const want = !prefetchOnHover || isWanted;

  return (
    <NextLink
      {...props}
      // `null` is Next's "decide for yourself", which is what an ordinary link gets.
      prefetch={want ? null : false}
      onFocus={(event) => {
        setIsWanted(true);
        onFocus?.(event);
      }}
      onMouseEnter={(event) => {
        setIsWanted(true);
        onMouseEnter?.(event);
      }}
      onTouchStart={(event) => {
        setIsWanted(true);
        onTouchStart?.(event);
      }}
    >
      {children}
      <Waiting />
    </NextLink>
  );
}
