'use client';

import { LayoutSideContentLeft } from '@gravity-ui/icons';
import {
  Button,
  KbdContent,
  KbdRoot,
  ScrollShadow,
  TooltipContent,
  TooltipRoot,
} from '@heroui/react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { useSidebar } from './sidebar-state';

/** Narrow enough for a rail, and wide enough that an icon still has a 40px target. */
const EXPANDED_WIDTH = 'w-60';
const COLLAPSED_WIDTH = 'w-14';

export type DesktopSidebarProps = { header: ReactNode; footer: ReactNode; children: ReactNode };

/** The workspace's sidebar from `lg`: brand, the navigation, and the person's menu at its foot. */
export function DesktopSidebar({ header, footer, children }: DesktopSidebarProps) {
  const { isCollapsed } = useSidebar();

  return (
    <aside
      className={`hidden h-dvh shrink-0 flex-col border-r border-separator transition-[width] duration-(--duration-base) ease-move motion-reduce:transition-none lg:flex ${isCollapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH}`}
      data-collapsed={isCollapsed}
    >
      {header}
      <ScrollShadow hideScrollBar className="min-h-0 flex-1 px-2 py-3">
        <div className="flex min-h-full flex-col">{children}</div>
      </ScrollShadow>
      <div className="shrink-0 border-t border-separator p-2">{footer}</div>
    </aside>
  );
}

export function SidebarToggle() {
  const t = useTranslations('nav');
  const { isCollapsed, toggle } = useSidebar();
  const label = t(isCollapsed ? 'expandSidebar' : 'collapseSidebar');

  return (
    <TooltipRoot delay={300}>
      <Button
        isIconOnly
        aria-keyshortcuts="Meta+B Control+B"
        aria-label={label}
        className="hidden lg:inline-flex"
        size="sm"
        variant="ghost"
        onPress={toggle}
      >
        <LayoutSideContentLeft aria-hidden />
      </Button>
      <TooltipContent className="flex items-center gap-2" placement="bottom">
        {label}
        <KbdRoot>
          <KbdContent>B</KbdContent>
        </KbdRoot>
      </TooltipContent>
    </TooltipRoot>
  );
}
