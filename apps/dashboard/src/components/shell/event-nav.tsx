'use client';

import { usePathname } from 'next/navigation';

import { eventNavItems } from '../../lib/navigation';
import { SidebarLink } from './sidebar-link';
import { useSidebar } from './sidebar-state';

/** The event you're inside, nested under Events. Comes from the `@eventnav` slot. */
export function EventNav({ eventId, name }: { eventId: string; name: string }) {
  const pathname = usePathname();
  const { isCollapsed } = useSidebar();
  const items = eventNavItems(eventId);

  if (isCollapsed) {
    return (
      <div className="my-1 flex flex-col gap-0.5 border-y border-separator py-1">
        {items.map(({ href, label, icon }) => (
          <SidebarLink
            key={href}
            href={href}
            icon={icon}
            isCurrent={pathname === href}
            label={`${name}: ${label}`}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="mt-1 ml-5 flex flex-col gap-0.5 border-l border-separator pl-2">
      <p className="truncate px-2.5 pt-1 pb-0.5 text-xs font-medium text-muted" title={name}>
        {name}
      </p>
      {items.map(({ href, label, icon }) => (
        <SidebarLink
          key={href}
          href={href}
          icon={icon}
          isCurrent={pathname === href}
          label={label}
        />
      ))}
    </div>
  );
}
