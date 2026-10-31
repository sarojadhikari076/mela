'use client';

import { TooltipContent, TooltipRoot } from '@heroui/react';
import NextLink from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { Focusable } from 'react-aria-components';

import type { NavIcon } from '../../lib/navigation';
import { useSidebar } from './sidebar-state';

/** Every row in the sidebar shares this, so current, hover and focus states always match. */
export const SIDEBAR_ROW =
  'flex min-h-9 w-full min-w-0 items-center gap-2.5 rounded-xl px-2.5 text-sm no-underline outline-none transition-colors hover:bg-default focus-visible:ring-2 focus-visible:ring-focus';

export const SIDEBAR_ROW_CURRENT = 'bg-default font-medium';

export function SidebarLink({
  href,
  label,
  icon: Icon,
  isCurrent,
  trailing,
}: {
  href: ComponentProps<typeof NextLink>['href'];
  label: string;
  icon?: NavIcon;
  isCurrent: boolean;
  trailing?: ReactNode;
}) {
  const { isCollapsed, onNavigate } = useSidebar();

  const link = (
    <NextLink
      aria-current={isCurrent ? 'page' : undefined}
      aria-label={isCollapsed ? label : undefined}
      className={`${SIDEBAR_ROW} ${isCurrent ? SIDEBAR_ROW_CURRENT : ''} ${isCollapsed ? 'justify-center px-0' : ''}`}
      href={href}
      onClick={onNavigate}
    >
      {Icon && <Icon aria-hidden className={`size-5 shrink-0 ${isCurrent ? '' : 'text-muted'}`} />}
      {!isCollapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
      {!isCollapsed && trailing}
    </NextLink>
  );

  if (!isCollapsed) {
    return link;
  }

  return (
    <TooltipRoot delay={0}>
      <Focusable>{link}</Focusable>
      <TooltipContent placement="right">{label}</TooltipContent>
    </TooltipRoot>
  );
}
