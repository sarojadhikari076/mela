'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { Chip, Paragraph } from '@heroui/react';
import { usePathname } from 'next/navigation';

import { PLATFORM_NAV } from '../../lib/labels/platform-labels';
import { isActive } from '../../lib/navigation';
import { SidebarLink } from '../../shared/shell/sidebar-link';
import { useSidebar } from '../../shared/shell/sidebar-state';

export type PlatformNavProps = { reviewCount: number };

/** The console's own sections, and the way back to the organiser dashboard. */
export function PlatformNav({ reviewCount }: PlatformNavProps) {
  const pathname = usePathname();
  const { isCollapsed } = useSidebar();

  return (
    <nav aria-label="Platform" className="flex flex-col gap-5">
      <div className="flex flex-col gap-0.5">
        {!isCollapsed && (
          <Paragraph size="xs" className="px-2.5 pb-1 font-medium text-muted">
            Platform
          </Paragraph>
        )}
        {PLATFORM_NAV.map(({ href, label, icon, isExact }) => (
          <SidebarLink
            key={href}
            href={href}
            icon={icon}
            isCurrent={isActive(href, pathname, isExact)}
            label={label}
            trailing={
              label === 'Events' && reviewCount > 0 ? (
                <Chip
                  aria-label={`${String(reviewCount)} to review`}
                  className="ml-auto tabular-nums"
                  color="warning"
                  size="sm"
                  variant="soft"
                >
                  {reviewCount}
                </Chip>
              ) : undefined
            }
          />
        ))}
      </div>
      <SidebarLink href="/" icon={ArrowLeft} isCurrent={false} label="Organiser dashboard" />
    </nav>
  );
}
