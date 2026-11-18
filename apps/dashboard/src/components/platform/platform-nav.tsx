'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { Chip, Paragraph } from '@heroui/react';
import { usePathname } from 'next/navigation';

import { PLATFORM_NAV } from '../../lib/labels/platform-labels';
import { isActive } from '../../lib/navigation';
import { SidebarLink } from '../../shared/shell/sidebar-link';
import { useSidebar } from '../../shared/shell/sidebar-state';

export type PlatformNavProps = { reviewCount: number };

/** The console's own sections, grouped, and the way back to the organiser dashboard at the foot. */
export function PlatformNav({ reviewCount }: PlatformNavProps) {
  const pathname = usePathname();
  const { isCollapsed } = useSidebar();

  return (
    <nav aria-label="Platform" className="flex flex-1 flex-col gap-5">
      {PLATFORM_NAV.map(({ label, items }) => (
        <div key={label ?? 'overview'} className="flex flex-col gap-0.5">
          {label && !isCollapsed && (
            <Paragraph size="xs" className="px-2.5 pb-1 font-medium text-muted">
              {label}
            </Paragraph>
          )}
          {items.map(({ href, label: linkLabel, icon, isExact }) => (
            <SidebarLink
              key={href}
              href={href}
              icon={icon}
              isCurrent={isActive(href, pathname, isExact)}
              label={linkLabel}
              trailing={
                linkLabel === 'Events' && reviewCount > 0 ? (
                  <Chip
                    aria-label={`${String(reviewCount)} to review`}
                    className="ml-auto tabular-nums"
                    size="sm"
                  >
                    {reviewCount}
                  </Chip>
                ) : undefined
              }
            />
          ))}
        </div>
      ))}
      <div className="mt-auto border-t border-separator pt-3">
        <SidebarLink href="/" icon={ArrowLeft} isCurrent={false} label="Organiser dashboard" />
      </div>
    </nav>
  );
}
