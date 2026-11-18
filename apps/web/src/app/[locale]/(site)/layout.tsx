import type { ReactNode } from 'react';

import { SiteChrome } from '../../../components/site-chrome';

export type SiteLayoutProps = { children: ReactNode };

/** Buyers' pages: discovery, events, their tickets and the legal pages. */
export default function SiteLayout({ children }: SiteLayoutProps) {
  return <SiteChrome>{children}</SiteChrome>;
}
