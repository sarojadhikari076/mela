import { ToastProvider } from '@heroui/react';
import { includesLine, needsTwoFactor, roleCan, type Membership } from '@mela/contracts';
import { PendingWorkProvider } from '@mela/ui';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { EventActionsHost, SidebarEventMenu } from '../../components/events/event-actions';
import { StepUpHost } from '../../components/security/step-up';
import type { EventChoice } from '../../lib/event-choice';
import { requestTime } from '../../lib/event-summary';
import { SIDEBAR_COOKIE, SIDEBAR_EVENT_COOKIE } from '../../lib/navigation';
import { getEventChoices } from '../../lib/server/event-directory';
import { signInReturningHere } from '../../lib/server/return-path';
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
import { BottomNav } from '../../shared/shell/bottom-nav';
import { CommandPalette } from '../../shared/shell/command-palette';
import { EventNav } from '../../shared/shell/event-nav';
import { NavLinks } from '../../shared/shell/nav-links';
import { NotificationsMenu } from '../../shared/shell/notifications-menu';
import { OrganizationSwitcher } from '../../shared/shell/organization-switcher';
import { PageBanners } from '../../shared/shell/page-banners';
import { ShellUnavailable } from '../../shared/shell/shell-unavailable';
import { DesktopSidebar } from '../../shared/shell/sidebar';
import { SidebarBrand } from '../../shared/shell/sidebar-brand';
import { SidebarProvider } from '../../shared/shell/sidebar-state';
import { TopBar } from '../../shared/shell/top-bar';
import { UserMenu } from '../../shared/shell/user-menu';

/**
 * A venue that sells no tickets has no events and no event pages to edit (decision 670); the
 * menus read what it offers from `PlanProvider`.
 */
function ticketingFor({ offers, role }: Membership) {
  const sellsTickets = includesLine(offers, 'tickets');

  return {
    sellsTickets,
    canEditEvents: sellsTickets && roleCan(role, 'write', 'Event'),
    canReadOrders: sellsTickets && roleCan(role, 'read', 'Order'),
  };
}

type NavigationProps = {
  memberships: Membership[];
  activeId: string;
  /** Null for a venue that sells no tickets, which has no event section. */
  events: EventChoice[] | null;
  rememberedEvent: string | undefined;
  canEditEvents: boolean;
};

/**
 * The sidebar's contents, and the phone sheet's: the organisation, the workspace, and one event's
 * sections under its select with the event's menu beside it (decision 890).
 */
function Navigation({
  memberships,
  activeId,
  events,
  rememberedEvent,
  canEditEvents,
}: NavigationProps) {
  return (
    <div className="flex flex-1 flex-col gap-4">
      <OrganizationSwitcher organizations={memberships} activeId={activeId} />
      <NavLinks
        eventNav={
          events && (
            // Keyed: `NavLinks` places it inside its mapped groups, and an element made here, on
            // the server, keeps its owner there, so React asks this side for the key.
            <EventNav
              key="event-nav"
              actions={<SidebarEventMenu />}
              canEditEvents={canEditEvents}
              defaultEventId={chooseSidebarEvent(events, rememberedEvent, requestTime())}
              events={events}
            />
          )
        }
      />
    </div>
  );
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
  // A read that fails for the network's sake keeps the shell, with a retry (UX-13). Signed out is
  // null; unknown is undefined.
  const user = await getCurrentUser().catch(() => undefined);

  if (user === undefined) {
    return <ShellUnavailable />;
  }

  if (!user) {
    redirect(await signInReturningHere());
  }

  const session = await Promise.all([getMemberships(), getActiveMembership(), cookies()]).catch(
    () => null,
  );

  if (!session) {
    return <ShellUnavailable />;
  }

  const [memberships, active, cookieStore] = session;

  if (!active) {
    // Everything here is an organisation's; a person with none is asked to set one up (ADR 0015).
    // Never decided by the page asked for: Next reuses a layout's answer across the pages under it.
    redirect('/welcome');
  }

  const { sellsTickets, canEditEvents, canReadOrders } = ticketingFor(active);
  // A problem here shouldn't take the whole dashboard down with it.
  const [bell, events, plan, notices] = await Promise.all([
    getBell(active.id).catch(() => ({ items: [], issues: null })),
    sellsTickets ? getEventChoices(active.id).catch(() => []) : [],
    getPlan(active.id).catch(() => null),
    getAnnouncements(active.id).catch(() => []),
  ]);
  const doorUrl = process.env.DOOR_URL ?? '';
  const navigation = (
    <Navigation
      activeId={active.id}
      canEditEvents={canEditEvents}
      events={sellsTickets ? events : null}
      memberships={memberships}
      rememberedEvent={cookieStore.get(SIDEBAR_EVENT_COOKIE)?.value}
    />
  );
  const { email, name, platformRole } = user;
  const menu = { doorUrl, email, name, platformRole, role: active.role };

  return (
    <SidebarProvider defaultCollapsed={cookieStore.get(SIDEBAR_COOKIE)?.value === 'collapsed'}>
      <QueryProvider>
        <PendingWorkProvider>
          <PlanProvider features={active.features} offers={active.offers} plan={plan}>
            <LiveProvider events={events} organizationId={active.id}>
              <div className="flex h-dvh overflow-hidden">
                <DesktopSidebar
                  footer={<UserMenu {...menu} shape="block" />}
                  header={<SidebarBrand />}
                >
                  {navigation}
                </DesktopSidebar>

                <div className="flex min-w-0 flex-1 flex-col">
                  <TopBar crumbs={crumbs} navigation={navigation}>
                    <LiveIndicator />
                    <CommandPalette
                      canEditEvents={canEditEvents}
                      canReadOrders={canReadOrders}
                      doorUrl={doorUrl}
                      memberships={memberships}
                      organizationId={active.id}
                      platformRole={user.platformRole}
                      role={active.role}
                    />
                    <NotificationsMenu issues={bell.issues} items={bell.items} />
                    <div className="flex lg:hidden">
                      <UserMenu {...menu} />
                    </div>
                  </TopBar>

                  <PageBanners
                    active={active}
                    // Only while there is no authenticator to use: one that is set up is asked for
                    // when protected work is, in the step-up sheet (ADR 0015).
                    needsTwoStep={!user.twoFactor.enabled && needsTwoFactor(user, active.role)}
                    notices={notices}
                    viewing={user.viewing}
                  />
                  <main
                    className="@container/page min-h-0 flex-1 overflow-y-auto p-4 lg:p-6"
                    id="main"
                  >
                    {children}
                  </main>
                  <BottomNav />
                </div>

                <EventActionsHost />
                <StepUpHost />
                <ToastProvider />
              </div>
            </LiveProvider>
          </PlanProvider>
        </PendingWorkProvider>
      </QueryProvider>
    </SidebarProvider>
  );
}
