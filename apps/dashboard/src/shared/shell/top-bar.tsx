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

/** The shell's top bar. `relative` positions the page rail on its bottom border. */
export function TopBar({ navigation, crumbs, badge, children }: TopBarProps) {
  return (
    <header className="relative flex h-14 shrink-0 items-center gap-2 border-b border-separator bg-background px-4">
      <div className="flex items-center gap-2 lg:hidden">
        {navigation !== undefined && <MobileNav>{navigation}</MobileNav>}
        <Logo />
      </div>
      <SidebarToggle />
      {badge}
      {crumbs !== undefined && <div className="hidden min-w-0 md:block">{crumbs}</div>}
      <div className="ml-auto flex items-center gap-2">{children}</div>
      <PageRail />
    </header>
  );
}
