'use client';

import { buttonVariants } from '@heroui/react';
import NextLink from 'next/link';
import { usePathname } from 'next/navigation';

import { eventNavItems } from '../../lib/navigation';

export type EventTabsProps = { eventId: string; canEdit: boolean };

/** The sidebar does this job on a wide screen. A phone would need to open the drawer first. */
export function EventTabs({ eventId, canEdit }: EventTabsProps) {
  const pathname = usePathname();
  const tabs = eventNavItems(eventId, canEdit);

  return (
    <nav aria-label="Event" className="flex gap-1 overflow-x-auto">
      {tabs.map(({ label, href, icon: Icon }) => {
        const active = pathname === href;

        return (
          <NextLink
            key={href}
            aria-current={active ? 'page' : undefined}
            className={buttonVariants({ variant: active ? 'secondary' : 'ghost', size: 'sm' })}
            href={href}
          >
            <Icon aria-hidden />
            {label}
          </NextLink>
        );
      })}
    </nav>
  );
}
