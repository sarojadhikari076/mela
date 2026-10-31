'use client';

import { ChevronRight } from '@gravity-ui/icons';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Button } from 'react-aria-components';

import { isActive, NAV_GROUPS, type NavEntry } from '../../lib/navigation';
import { SIDEBAR_ROW, SIDEBAR_ROW_CURRENT, SidebarLink } from './sidebar-link';
import { useSidebar } from './sidebar-state';

function NestedList({ children }: { children: ReactNode }) {
  return (
    <div className="ml-5 flex flex-col gap-0.5 border-l border-separator pl-2">{children}</div>
  );
}

/** A section with children opens and closes, and stays open while you're inside it. */
function NavSection({
  item,
  canEditEvents,
  eventNav,
}: {
  item: NavEntry;
  canEditEvents: boolean;
  eventNav: ReactNode;
}) {
  const pathname = usePathname();
  const { isCollapsed } = useSidebar();
  const [isOpen, setIsOpen] = useState(true);
  const { href, label, icon: Icon, children = [] } = item;
  const visible = children.filter(({ needsEventEditor }) => canEditEvents || !needsEventEditor);
  const isInside = isActive(href, pathname);

  if (isCollapsed) {
    return (
      <>
        <SidebarLink href={href} icon={Icon} isCurrent={pathname === href} label={label} />
        {eventNav}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-0.5">
      <Button
        aria-expanded={isOpen}
        className={`${SIDEBAR_ROW} ${isInside && !isOpen ? SIDEBAR_ROW_CURRENT : ''} cursor-default`}
        onPress={() => {
          setIsOpen(!isOpen);
        }}
      >
        <Icon aria-hidden className="size-5 shrink-0 text-muted" />
        <span className="min-w-0 flex-1 truncate text-left">{label}</span>
        <ChevronRight
          aria-hidden
          className={`size-4 shrink-0 text-muted transition-transform duration-200 motion-reduce:transition-none ${isOpen ? 'rotate-90' : ''}`}
        />
      </Button>
      {/* Animating grid rows is how a height of "auto" transitions without measuring. */}
      <div
        className={`grid transition-[grid-template-rows,visibility] duration-200 motion-reduce:transition-none ${isOpen ? 'grid-rows-[1fr]' : 'invisible grid-rows-[0fr]'}`}
        inert={!isOpen}
      >
        <div className="flex min-h-0 flex-col gap-0.5 overflow-hidden">
          <NestedList>
            {visible.map((child) => (
              <SidebarLink
                key={child.href}
                href={child.href}
                isCurrent={pathname === child.href}
                label={child.label}
              />
            ))}
          </NestedList>
          {eventNav}
        </div>
      </div>
    </div>
  );
}

/** The main navigation, shared by the sidebar and the phone drawer. */
export function NavLinks({
  canEditEvents,
  eventNav,
}: {
  canEditEvents: boolean;
  eventNav: ReactNode;
}) {
  const pathname = usePathname();
  const { isCollapsed } = useSidebar();

  return (
    <nav aria-label="Main" className="flex flex-col gap-5">
      {NAV_GROUPS.map(({ label, items }) => (
        <div key={label} className="flex flex-col gap-0.5">
          {!isCollapsed && <p className="px-2.5 pb-1 text-xs font-medium text-muted">{label}</p>}
          {items.map((item) =>
            item.children ? (
              <NavSection
                key={item.href}
                canEditEvents={canEditEvents}
                eventNav={eventNav}
                item={item}
              />
            ) : (
              <SidebarLink
                key={item.href}
                href={item.href}
                icon={item.icon}
                isCurrent={isActive(item.href, pathname)}
                label={item.label}
              />
            ),
          )}
        </div>
      ))}
    </nav>
  );
}
