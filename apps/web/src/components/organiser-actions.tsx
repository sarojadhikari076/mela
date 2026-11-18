'use client';

import { buttonVariants } from '@heroui/react';
import { useTranslations } from 'next-intl';
import { Suspense } from 'react';

import { usePathname } from '../i18n/navigation';
import { isOrganiserPath, isVenuePath, type DashboardLinks } from '../lib/site-links';

const HEADER_LINK =
  'inline-flex min-h-11 items-center text-sm whitespace-nowrap text-muted transition-colors hover:text-foreground';

export type OrganiserActionsProps = { links: DashboardLinks };

function ActionsForPage({ links }: OrganiserActionsProps) {
  const t = useTranslations('site.nav');
  const pathname = usePathname();

  if (!isOrganiserPath(pathname)) {
    return null;
  }

  return (
    <div className="hidden items-center gap-4 lg:flex">
      <a className={HEADER_LINK} href={links.signIn}>
        {t('signIn')}
      </a>
      {isVenuePath(pathname) && links.whatsapp ? (
        <a
          className={buttonVariants({ size: 'sm', className: 'press' })}
          href={links.whatsapp}
          rel="noopener"
          target="_blank"
        >
          {t('whatsapp')}
        </a>
      ) : (
        <a className={buttonVariants({ size: 'sm', className: 'press' })} href={links.signUp}>
          {t('startSelling')}
        </a>
      )}
    </div>
  );
}

/**
 * Sign in and Start selling, on the organiser pages only. On a buyer's page a button inviting
 * them to sell is a way out of buying, so it isn't there. The organiser pages are built ahead with
 * their address, so the buttons are in their HTML; a page that knows its address only in the
 * browser shows nothing until it does, which on a buyer's page is what it shows anyway.
 */
export function OrganiserActions({ links }: OrganiserActionsProps) {
  return (
    <Suspense fallback={null}>
      <ActionsForPage links={links} />
    </Suspense>
  );
}
