'use client';

import { Paragraph } from '@heroui/react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Fragment, type ReactNode } from 'react';

import { isWorkspaceItemActive, navGroupsFor, type NavGroup } from '../../lib/navigation';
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
          isCurrent={isWorkspaceItemActive(item, pathname)}
          label={t(item.label)}
        />
      ))}
    </div>
  );
}

export type NavLinksProps = {
  /** One event's sections under its select (decision 890), for an organisation that sells tickets. */
  eventNav?: ReactNode;
};

/**
 * The navigation, shared by the sidebar and the phone sheet: the workspace, then one event's
 * sections, then the organisation's own pages at the foot, above the person's menu. What the
 * organisation offers decides its menus (decision 670).
 */
export function NavLinks({ eventNav }: NavLinksProps) {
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
        <Fragment key={group.label}>
          <GroupLinks {...group} />
          {/* Under ticketing's own pages, before a venue's, where it offers both. */}
          {(group.label === 'events' || work.length === 1) && eventNav}
        </Fragment>
      ))}
      {organisation && (
        <div className="mt-auto border-t border-separator pt-3">
          <GroupLinks {...organisation} />
        </div>
      )}
    </nav>
  );
}
