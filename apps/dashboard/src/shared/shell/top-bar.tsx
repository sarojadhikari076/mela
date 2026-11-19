import { Logo, PageRail } from '@mela/ui';
import type { ReactNode } from 'react';

import { MobileNav } from './mobile-nav';
import { SidebarToggle } from './sidebar';

export type TopBarProps = {
  /** The phone sheet's contents, behind the menu button below `lg`. */
  navigation?: ReactNode;
  crumbs?: ReactNode;
  /** Beside the toggle at every width, such as the console's Platform chip. */
  badge?: ReactNode;
  /** The controls on the right: search, notifications, the person's menu on a phone. */
  children?: ReactNode;
};

/**
 * The shell's top bar. `relative` positions the page rail on its bottom border.
 *
 * On a phone the trail is only the event, on an event's pages (decision 892), and it takes the
 * logo's place: the logo is still the menu sheet's heading, and Home is in the bottom bar.
 */
export function TopBar({ navigation, crumbs, badge, children }: TopBarProps) {
  return (
    <header className="group/top relative flex h-14 shrink-0 items-center gap-2 border-b border-separator bg-background px-4">
      <div className="flex shrink-0 items-center gap-2 lg:hidden">
        {navigation !== undefined && <MobileNav>{navigation}</MobileNav>}
        <span className="flex max-md:group-has-data-event-crumb/top:hidden">
          <Logo />
        </span>
      </div>
      <SidebarToggle />
      {badge}
      {crumbs !== undefined && <div className="flex min-w-0">{crumbs}</div>}
      <div className="ml-auto flex shrink-0 items-center gap-2">{children}</div>
      <PageRail />
    </header>
  );
}
