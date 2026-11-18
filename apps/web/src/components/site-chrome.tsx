import { Paragraph } from '@heroui/react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { isDemoMode } from '../lib/demo-mode';

import { SiteFooter } from './site-footer';
import { SiteHeader } from './site-header';

export type MainAreaProps = { children: ReactNode };

/**
 * The skip link's target, on the one element every shell renders round its page. Each route
 * renders its own `main`, so an id per route would be an id a new route could forget.
 */
export function MainArea({ children }: MainAreaProps) {
  return (
    <div className="flex flex-1 flex-col" id="main">
      {children}
    </div>
  );
}

export type SiteChromeProps = { children: ReactNode };

/** The site's header and footer round a buyer's or an organiser's page (decision 782). */
export function SiteChrome({ children }: SiteChromeProps) {
  return (
    <>
      <SiteHeader />
      <MainArea>{children}</MainArea>
      <SiteFooter />
    </>
  );
}

/** One slim line above every page of a demo deployment, so nobody mistakes it for a sale. */
export function DemoBanner() {
  const t = useTranslations('site');

  if (!isDemoMode()) {
    return null;
  }

  return (
    <Paragraph
      className="bg-warning px-4 py-1.5 text-center font-semibold text-warning-foreground print:hidden"
      role="note"
      size="xs"
    >
      {t('demoBanner')}
    </Paragraph>
  );
}
