import type { Metadata } from 'next';
import { Suspense, type ReactNode } from 'react';

import { MeShell } from '../../../../components/me/shell/me-shell';

/** One person's own pages: never in a search engine's index. */
export const metadata: Metadata = { robots: { index: false } };

export type MeLayoutProps = { children: ReactNode };

/**
 * The storefront's signed-in area (ADR 0015), inside the site's header and footer. Every page is
 * the same for everyone and filled in the browser through the storefront's own session.
 */
export default function MeLayout({ children }: MeLayoutProps) {
  // The shell reads the pathname, which a function's or a contact's address makes depend on its id:
  // Cache Components needs a boundary above that, or the build cannot prerender those pages.
  return (
    <Suspense>
      <MeShell>{children}</MeShell>
    </Suspense>
  );
}
