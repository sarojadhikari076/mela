'use client';

import { Paragraph } from '@heroui/react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { isItemActive, navGroupsFor, type NavGroup } from '../../lib/navigation';
import { useOffers } from '../plan/plan-provider';

import { SidebarLink } from './sidebar-link';
import { useSidebar } from './sidebar-state';

function GroupLinks({ label, items, isLabelled = false }: NavGroup) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const { isCollapsed } = useSidebar();

  return (
    <div className="flex flex-col gap-0.5">
      {isLabelled && !isCollapsed && (
        <Paragraph size="xs" className="px-2.5 pb-1 font-medium text-muted">
          {t(label)}
        </Paragraph>
      )}
      {items.map((item) => (
        <SidebarLink
          key={item.href}
          href={item.href}
          icon={item.icon}
          isCurrent={isItemActive(item, pathname)}
          label={t(item.label)}
        />
      ))}
    </div>
  );
}

/**
 * The workspace navigation, shared by the sidebar and the phone sheet (decision 742). What the
 * organisation offers decides its menus (decision 670); the organisation's own pages sit at the
 * foot, above the person's menu.
 */
export function NavLinks() {
  const t = useTranslations('nav');
  const groups = navGroupsFor(useOffers());
  const others = groups.filter(({ label }) => label !== 'organisation');
  // One line of business reads as one list; two keep their headings apart.
  const work = others.some(({ isLabelled }) => isLabelled)
    ? others
    : [{ label: 'workspace' as const, items: others.flatMap(({ items }) => items) }];
  const organisation = groups.find(({ label }) => label === 'organisation');

  return (
    <nav aria-label={t('main')} className="flex flex-1 flex-col gap-5">
      {work.map((group) => (
        <GroupLinks key={group.label} {...group} />
      ))}
      {organisation && (
        <div className="mt-auto border-t border-separator pt-3">
          <GroupLinks {...organisation} />
        </div>
      )}
    </nav>
  );
}
