'use client';

import { PendingWork, usePrefetchIntent } from '@mela/ui';
import { useLinkStatus } from 'next/link';
import type { ComponentProps } from 'react';

import { Link } from '../i18n/navigation';

/**
 * A link, in the buyer's language, that tells the page rail when it is waiting, for the places a buyer waits: the header,
 * and an event card on the home page, whose destination is rendered on the server from a live
 * read.
 *
 * `useLinkStatus` reports false for a route Next has already prefetched, so a link that is ready
 * stays silent and the rail is only ever about a wait that is really happening.
 *
 * The dashboard has its own twin of this in `apps/dashboard/src/shared/app-link.tsx`, which also
 * carries that app's prefetch-on-hover policy. They are not shared, because sharing them would
 * put `next` into `@mela/ui`, and the package is deliberately free of a framework: all either
 * file does is ask Next a question and pass the answer to a component that already exists.
 */
function Waiting() {
  const { pending } = useLinkStatus();

  return <PendingWork isPending={pending} />;
}

export type AppLinkProps = Omit<ComponentProps<typeof Link>, 'prefetch'> & {
  /**
   * Prefetch when someone points at the link, focuses it or touches it, rather than when it is
   * drawn. For the header's and footer's links, which every page draws: prefetching all of them as
   * a page loads put 17 requests ahead of its content, and cost find-tickets its LCP (doc 11).
   */
  prefetchOnHover?: boolean;
};

export function AppLink({ prefetchOnHover = false, children, ...props }: AppLinkProps) {
  return (
    <Link {...props} {...usePrefetchIntent<HTMLAnchorElement>(prefetchOnHover, props)}>
      {children}
      <Waiting />
    </Link>
  );
}
