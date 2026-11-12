import { TriangleExclamation } from '@gravity-ui/icons';
import { Paragraph, ToastProvider } from '@heroui/react';
import { needsTwoFactor, roleCan } from '@mela/contracts';
import { Logo, PageRail, PendingWorkProvider } from '@mela/ui';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { requestTime } from '../../lib/event-summary';
import { SIDEBAR_COOKIE, SIDEBAR_EVENT_COOKIE } from '../../lib/navigation';
import { getSidebarEvents } from '../../lib/server/event-directory';
import { signInReturningHere } from '../../lib/server/return-path';
import {
  getActiveMembership,
  getBell,
  getCurrentUser,
  getMemberships,
} from '../../lib/server/session';
import { chooseSidebarEvent } from '../../lib/sidebar-event';
import { LiveIndicator } from '../../shared/live/live-indicator';
import { LiveProvider } from '../../shared/live/live-provider';
import { QueryProvider } from '../../shared/query/query-provider';
import { CommandPalette } from '../../shared/shell/command-palette';
import { MobileNav } from '../../shared/shell/mobile-nav';
import { NavLinks } from '../../shared/shell/nav-links';
import { NotificationsMenu } from '../../shared/shell/notifications-menu';
import { OrganizationSwitcher } from '../../shared/shell/organization-switcher';
import { DesktopSidebar, SidebarToggle } from '../../shared/shell/sidebar';
import { SidebarBrand } from '../../shared/shell/sidebar-brand';
import { SidebarProvider } from '../../shared/shell/sidebar-state';
import { UserMenu } from '../../shared/shell/user-menu';

export type AppLayoutProps = {
  children: ReactNode;
  crumbs: ReactNode;
};

/**
 * Everything in this group needs a session. The API is what enforces it.
 *
 * `crumbs` is a parallel route, so it renders on the server from the URL. The event's name is there
 * on first paint, with nothing to fill in after hydration.
 */
export default async function AppLayout({ children, crumbs }: AppLayoutProps) {
  const user = await getCurrentUser();

  if (!user) {
    redirect(await signInReturningHere());
  }

  const [memberships, active, cookieStore] = await Promise.all([
    getMemberships(),
    getActiveMembership(),
    cookies(),
  ]);

  if (!active) {
    redirect('/organizations/new');
  }

  // The API refuses this role's routes until it's done, so nothing here would load anyway.
  if (needsTwoFactor(user, active.role)) {
    redirect('/security');
  }

  // A problem here shouldn't take the whole dashboard down with it.
  const [bell, events] = await Promise.all([
    getBell(active.id).catch(() => ({ items: [], issues: null })),
    getSidebarEvents(active.id).catch(() => []),
  ]);
  const canEditEvents = roleCan(active.role, 'write', 'Event');
  const canReadOrders = roleCan(active.role, 'read', 'Order');
  const navigation = (
    <div className="flex flex-col gap-4">
      <OrganizationSwitcher organizations={memberships} activeId={active.id} />
      <NavLinks
        canEditEvents={canEditEvents}
        defaultEventId={chooseSidebarEvent(
          events,
          cookieStore.get(SIDEBAR_EVENT_COOKIE)?.value,
          requestTime(),
        )}
        events={events}
      />
    </div>
  );

  return (
    <SidebarProvider defaultCollapsed={cookieStore.get(SIDEBAR_COOKIE)?.value === 'collapsed'}>
      <QueryProvider>
        <PendingWorkProvider>
          <LiveProvider events={events} organizationId={active.id}>
            <div className="flex h-dvh overflow-hidden">
              <DesktopSidebar header={<SidebarBrand />}>{navigation}</DesktopSidebar>

              <div className="flex min-w-0 flex-1 flex-col">
                {/*
                  `relative` is what the page rail is positioned against: it sits on this header's
                  bottom border, so a slow page never pushes the one below it down.
                */}
                <header className="relative flex h-14 shrink-0 items-center gap-2 border-b border-separator bg-background px-4">
                  <div className="flex items-center gap-2 lg:hidden">
                    <MobileNav>{navigation}</MobileNav>
                    <Logo />
                  </div>
                  <SidebarToggle />
                  <div className="hidden min-w-0 md:block">{crumbs}</div>
                  <div className="ml-auto flex items-center gap-2">
                    <LiveIndicator />
                    <CommandPalette
                      canEditEvents={canEditEvents}
                      canReadOrders={canReadOrders}
                      doorUrl={process.env.DOOR_URL ?? ''}
                      memberships={memberships}
                      organizationId={active.id}
                      platformRole={user.platformRole}
                      role={active.role}
                    />
                    <NotificationsMenu issues={bell.issues} items={bell.items} />
                    <UserMenu
                      email={user.email}
                      name={user.name}
                      platformRole={user.platformRole}
                      role={active.role}
                    />
                  </div>
                  <PageRail />
                </header>

                {active.suspension && (
                  <div
                    className="flex items-start gap-2 border-b border-separator bg-danger-soft px-4 py-2.5 text-sm text-danger-soft-foreground"
                    role="status"
                  >
                    <TriangleExclamation aria-hidden className="mt-0.5 size-4 shrink-0" />
                    {/* The banner owns the colour and the size; see `report-issue-form.tsx`. */}
                    <Paragraph size="sm" className="text-inherit">
                      <strong>Mela has suspended {active.name}.</strong> “{active.suspension.reason}
                      ” Nothing sells, and you can only read, refund and scan until it’s lifted.
                      Reply to Mela support to sort it out.
                    </Paragraph>
                  </div>
                )}
                <main className="min-h-0 flex-1 overflow-y-auto p-4 lg:p-6" id="main">
                  {children}
                </main>
              </div>

              <ToastProvider />
            </div>
          </LiveProvider>
        </PendingWorkProvider>
      </QueryProvider>
    </SidebarProvider>
  );
}
