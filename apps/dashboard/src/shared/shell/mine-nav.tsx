'use client';

import { Gift, House } from '@gravity-ui/icons';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { SidebarLink } from './sidebar-link';

/**
 * Mine's own pages (ADR 0014): Home and the account's functions (A3); contacts and tickets join
 * them as Phase A builds them.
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
      <SidebarLink
        href="/mine/functions"
        icon={Gift}
        isCurrent={pathname.startsWith('/mine/functions')}
        label={t('mineFunctions')}
      />
    </nav>
  );
}
