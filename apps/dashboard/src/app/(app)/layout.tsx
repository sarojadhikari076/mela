import { ToastProvider } from '@heroui/react';
import { includesLine, needsTwoFactor, roleCan, type Membership } from '@mela/contracts';
import { Logo, PageRail, PendingWorkProvider } from '@mela/ui';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { requestTime } from '../../lib/event-summary';
import { SIDEBAR_COOKIE, SIDEBAR_EVENT_COOKIE } from '../../lib/navigation';
import { getSidebarEvents } from '../../lib/server/event-directory';
import { isOwnPage, signInReturningHere } from '../../lib/server/return-path';
import {
  getActiveMembership,
  getBell,
  getCurrentUser,
  getAnnouncements,
  getMemberships,
  getPlan,
} from '../../lib/server/session';
import { chooseSidebarEvent } from '../../lib/sidebar-event';
import { LiveIndicator } from '../../shared/live/live-indicator';
import { LiveProvider } from '../../shared/live/live-provider';
import { PlanProvider } from '../../shared/plan/plan-provider';
import { QueryProvider } from '../../shared/query/query-provider';
import { BareShell } from '../../shared/shell/bare-shell';
import { CommandPalette } from '../../shared/shell/command-palette';
import { MobileNav } from '../../shared/shell/mobile-nav';
import { NavLinks } from '../../shared/shell/nav-links';
import { NotificationsMenu } from '../../shared/shell/notifications-menu';
import { OrganizationSwitcher } from '../../shared/shell/organization-switcher';
import { PageBanners } from '../../shared/shell/page-banners';
import { DesktopSidebar, SidebarToggle } from '../../shared/shell/sidebar';
import { SidebarBrand } from '../../shared/shell/sidebar-brand';
import { SidebarProvider } from '../../shared/shell/sidebar-state';
import { UserMenu } from '../../shared/shell/user-menu';

/**
 * A venue that sells no tickets has no events for the sidebar and no event pages to edit (decision
 * 670); the menus read what it offers from `PlanProvider`.
 */
function ticketingFor({ offers, role }: Membership) {
  const sellsTickets = includesLine(offers, 'tickets');

  return {
    sellsTickets,
    canEditEvents: sellsTickets && roleCan(role, 'write', 'Event'),
    canReadOrders: sellsTickets && roleCan(role, 'read', 'Order'),
  };
}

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
    // Their own account and how they sign in need no organisation. Everything else does.
    if (await isOwnPage()) {
      return (
        <BareShell email={user.email} name={user.name}>
          {children}
        </BareShell>
      );
    }

    redirect('/organizations/new');
  }

  const { sellsTickets, canEditEvents, canReadOrders } = ticketingFor(active);
  // A problem here shouldn't take the whole dashboard down with it.
  const [bell, events, plan, notices] = await Promise.all([
    getBell(active.id).catch(() => ({ items: [], issues: null })),
    sellsTickets ? getSidebarEvents(active.id).catch(() => []) : [],
    getPlan(active.id).catch(() => null),
    getAnnouncements(active.id).catch(() => []),
  ]);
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
          <PlanProvider features={active.features} offers={active.offers} plan={plan}>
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

                  <PageBanners
                    active={active}
                    needsTwoStep={needsTwoFactor(user, active.role)}
                    notices={notices}
                    viewing={user.viewing}
                  />
                  <main className="min-h-0 flex-1 overflow-y-auto p-4 lg:p-6" id="main">
                    {children}
                  </main>
                </div>

                <ToastProvider />
              </div>
            </LiveProvider>
          </PlanProvider>
        </PendingWorkProvider>
      </QueryProvider>
    </SidebarProvider>
  );
}
