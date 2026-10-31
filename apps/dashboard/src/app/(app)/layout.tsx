import { ToastProvider } from '@heroui/react';
import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import { Logo } from '@ticketpulse/ui';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { CommandPalette } from '../../components/shell/command-palette';
import { MobileNav } from '../../components/shell/mobile-nav';
import { NavLinks } from '../../components/shell/nav-links';
import { NotificationsMenu } from '../../components/shell/notifications-menu';
import { OrganizationSwitcher } from '../../components/shell/organization-switcher';
import { DesktopSidebar, SidebarToggle } from '../../components/shell/sidebar';
import { SidebarBrand } from '../../components/shell/sidebar-brand';
import { SidebarProvider } from '../../components/shell/sidebar-state';
import { UserMenu } from '../../components/user-menu';
import { SIDEBAR_COOKIE } from '../../lib/navigation';
import {
  getActiveMembership,
  getAttention,
  getCurrentUser,
  getMemberships,
} from '../../lib/session';

/**
 * Everything in this group needs a session. The API is what enforces it.
 *
 * `crumbs` and `eventnav` are parallel routes, so they render on the server from the URL. The
 * event's name is there on first paint, with nothing to fill in after hydration.
 */
export default async function AppLayout({
  children,
  crumbs,
  eventnav,
}: {
  children: ReactNode;
  crumbs: ReactNode;
  eventnav: ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect('/sign-in');
  }

  const [memberships, active, cookieStore] = await Promise.all([
    getMemberships(),
    getActiveMembership(),
    cookies(),
  ]);

  if (!active) {
    redirect('/organizations/new');
  }

  // A problem here shouldn't take the whole dashboard down with it.
  const attention = await getAttention(active.id).catch(() => []);
  const canEditEvents = EVENT_EDITOR_ROLES.includes(active.role);
  const navigation = (
    <div className="flex flex-col gap-4">
      <OrganizationSwitcher organizations={memberships} activeId={active.id} />
      <NavLinks canEditEvents={canEditEvents} eventNav={eventnav} />
    </div>
  );

  return (
    <SidebarProvider defaultCollapsed={cookieStore.get(SIDEBAR_COOKIE)?.value === 'collapsed'}>
      <div className="flex h-dvh overflow-hidden">
        <DesktopSidebar header={<SidebarBrand />}>{navigation}</DesktopSidebar>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center gap-2 border-b border-separator bg-background px-4">
            <div className="flex items-center gap-2 lg:hidden">
              <MobileNav>{navigation}</MobileNav>
              <Logo />
            </div>
            <SidebarToggle />
            <div className="hidden min-w-0 md:block">{crumbs}</div>
            <div className="ml-auto flex items-center gap-2">
              <CommandPalette organizationId={active.id} canEditEvents={canEditEvents} />
              <NotificationsMenu items={attention} />
              <UserMenu
                name={user.name}
                email={user.email}
                organizationName={active.name}
                role={active.role}
              />
            </div>
          </header>

          <main className="mx-auto min-h-0 w-full max-w-5xl flex-1 overflow-y-auto px-4 py-8 lg:px-8">
            {children}
          </main>
        </div>

        <ToastProvider />
      </div>
    </SidebarProvider>
  );
}
