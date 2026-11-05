'use client';

import { usePathname } from 'next/navigation';

import { isActive, NAV_GROUPS, type NavGroup } from '../../lib/navigation';
import type { SidebarEvent } from '../../lib/sidebar-event';

import { EventNav } from './event-nav';
import { SidebarLink } from './sidebar-link';
import { useSidebar } from './sidebar-state';

function GroupLinks({ label, items }: NavGroup) {
  const pathname = usePathname();
  const { isCollapsed } = useSidebar();

  return (
    <div className="flex flex-col gap-0.5">
      {!isCollapsed && <p className="px-2.5 pb-1 text-xs font-medium text-muted">{label}</p>}
      {items.map(({ href, label: linkLabel, icon, isExact }) => (
        <SidebarLink
          key={href}
          href={href}
          icon={icon}
          isCurrent={isActive(href, pathname, isExact)}
          label={linkLabel}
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

/** The main navigation, shared by the sidebar and the phone drawer. */
export function NavLinks({ canEditEvents, events, defaultEventId }: NavLinksProps) {
  const { isCollapsed } = useSidebar();
  const [workspace, ...rest] = NAV_GROUPS;

  return (
    <nav aria-label="Main" className="flex flex-col gap-5">
      {workspace && <GroupLinks {...workspace} />}
      <div className="flex flex-col gap-0.5">
        {!isCollapsed && <p className="px-2.5 pb-1 text-xs font-medium text-muted">Event</p>}
        <EventNav canEditEvents={canEditEvents} defaultEventId={defaultEventId} events={events} />
      </div>
      {rest.map((group) => (
        <GroupLinks key={group.label} {...group} />
      ))}
    </nav>
  );
}
