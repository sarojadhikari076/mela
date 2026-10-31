'use client';

import { Logo } from '@ticketpulse/ui';
import NextLink from 'next/link';

import { useSidebar } from './sidebar-state';

export function SidebarBrand() {
  const { isCollapsed } = useSidebar();

  return (
    <NextLink
      aria-label="TicketPulse home"
      className={`flex h-14 shrink-0 items-center overflow-hidden border-b border-separator ${isCollapsed ? 'justify-center' : 'px-4'}`}
      href="/"
    >
      <Logo markOnly={isCollapsed} />
    </NextLink>
  );
}
