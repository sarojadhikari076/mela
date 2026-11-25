'use client';

import { Gift, House, Persons } from '@gravity-ui/icons';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { SidebarLink } from './sidebar-link';

/**
 * Mine's own pages (ADR 0014): Home, the account's functions (A3) and its contacts (A4); tickets
 * join them as Phase A builds them.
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
      <SidebarLink
        href="/mine/contacts"
        icon={Persons}
        isCurrent={pathname.startsWith('/mine/contacts')}
        label={t('mineContacts')}
      />
    </nav>
  );
}
