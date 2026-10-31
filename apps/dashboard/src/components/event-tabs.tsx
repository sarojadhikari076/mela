'use client';

import { buttonVariants } from '@heroui/react';
import type { Route } from 'next';
import NextLink from 'next/link';
import { usePathname } from 'next/navigation';

export function EventTabs({ eventId }: { eventId: string }) {
  const pathname = usePathname();
  const base = `/events/${eventId}`;
  const tabs = [
    { label: 'Details', href: base },
    { label: 'Tickets', href: `${base}/tickets` },
    { label: 'Capacity', href: `${base}/capacity` },
  ];

  return (
    <nav aria-label="Event" className="flex gap-1">
      {tabs.map(({ label, href }) => {
        const active = pathname === href;

        return (
          <NextLink
            key={href}
            aria-current={active ? 'page' : undefined}
            className={buttonVariants({ variant: active ? 'secondary' : 'ghost', size: 'sm' })}
            href={href as Route}
          >
            {label}
          </NextLink>
        );
      })}
    </nav>
  );
}
