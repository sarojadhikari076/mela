'use client';

import { Paragraph } from '@heroui/react';
import { includesLine } from '@mela/contracts';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { isActive, navGroupsFor, type NavGroup } from '../../lib/navigation';
import type { SidebarEvent } from '../../lib/sidebar-event';
import { useOffers } from '../plan/plan-provider';

import { EventNav } from './event-nav';
import { SidebarLink } from './sidebar-link';
import { useSidebar } from './sidebar-state';

function GroupLinks({ label, items }: NavGroup) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const { isCollapsed } = useSidebar();

  return (
    <div className="flex flex-col gap-0.5">
      {!isCollapsed && (
        <Paragraph size="xs" className="px-2.5 pb-1 font-medium text-muted">
          {t(label)}
        </Paragraph>
      )}
      {items.map(({ href, label: linkLabel, icon, isExact }) => (
        <SidebarLink
          key={href}
          href={href}
          icon={icon}
          isCurrent={isActive(href, pathname, isExact)}
          label={t(linkLabel)}
        />
      ))}
    </div>
  );
}

export type NavLinksProps = {
  canEditEvents: boolean;
  events: SidebarEvent[];
  defaultEventId: string | null;
};

/**
 * The main navigation, shared by the sidebar and the phone drawer. What the organisation offers
 * decides which menus it has (decision 670).
 */
export function NavLinks({ canEditEvents, events, defaultEventId }: NavLinksProps) {
  const t = useTranslations('nav');
  const { isCollapsed } = useSidebar();
  const offers = useOffers();
  const [workspace, ...rest] = navGroupsFor(offers);

  return (
    <nav aria-label={t('main')} className="flex flex-col gap-5">
      {workspace && <GroupLinks {...workspace} />}
      {includesLine(offers, 'tickets') && (
        <div className="flex flex-col gap-0.5">
          {!isCollapsed && (
            <Paragraph size="xs" className="px-2.5 pb-1 font-medium text-muted">
              {t('event')}
            </Paragraph>
          )}
          <EventNav canEditEvents={canEditEvents} defaultEventId={defaultEventId} events={events} />
        </div>
      )}
      {rest.map((group) => (
        <GroupLinks key={group.label} {...group} />
      ))}
    </nav>
  );
}
