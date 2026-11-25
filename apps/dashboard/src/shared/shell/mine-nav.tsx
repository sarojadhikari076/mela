'use client';

import { House } from '@gravity-ui/icons';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { SidebarLink } from './sidebar-link';

/**
 * Mine's own pages (ADR 0014): Home now; a family's functions, contacts and tickets join it as
 * Phase A builds them.
 */
export function MineNav() {
  const t = useTranslations('nav');
  const pathname = usePathname();

  return (
    <nav aria-label={t('main')} className="flex flex-1 flex-col gap-0.5">
      <SidebarLink
        href="/mine"
        icon={House}
        isCurrent={pathname === '/mine'}
        label={t('mineHome')}
      />
    </nav>
  );
}
