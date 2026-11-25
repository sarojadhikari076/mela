import { ToastProvider } from '@heroui/react';
import type { Membership } from '@mela/contracts';
import { PendingWorkProvider } from '@mela/ui';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';

import { SIDEBAR_COOKIE } from '../../lib/navigation';
import { QueryProvider } from '../query/query-provider';

import { MineNav } from './mine-nav';
import { OrganizationSwitcher } from './organization-switcher';
import { DesktopSidebar } from './sidebar';
import { SidebarBrand } from './sidebar-brand';
import { SidebarProvider } from './sidebar-state';
import { TopBar } from './top-bar';
import { UserMenu } from './user-menu';
import { MINE } from './workspaces';

export type MineShellProps = {
  /** The page's breadcrumbs, as an account page has them. */
  crumbs?: ReactNode;
  name: string;
  email: string;
  memberships: Membership[];
  children: ReactNode;
};

/**
 * The person's own workspace (ADR 0014, decision 1123), drawn as an organisation's is: the
 * switcher with Mine chosen, Mine's pages, and the person's menu at the foot. Their account's
 * settings live here too, whoever they work for.
 */
export async function MineShell({ crumbs, name, email, memberships, children }: MineShellProps) {
  const cookieStore = await cookies();
  const navigation = (
    <div className="flex flex-1 flex-col gap-4">
      <OrganizationSwitcher activeId={MINE} organizations={memberships} />
      <MineNav />
    </div>
  );

  return (
    <SidebarProvider defaultCollapsed={cookieStore.get(SIDEBAR_COOKIE)?.value === 'collapsed'}>
      <QueryProvider>
        <PendingWorkProvider>
          <div className="flex h-dvh overflow-hidden">
            <DesktopSidebar
              footer={<UserMenu email={email} name={name} shape="block" />}
              header={<SidebarBrand />}
            >
              {navigation}
            </DesktopSidebar>
            <div className="flex min-w-0 flex-1 flex-col">
              <TopBar crumbs={crumbs} navigation={navigation}>
                <div className="flex lg:hidden">
                  <UserMenu email={email} name={name} />
                </div>
              </TopBar>
              <main className="@container/page min-h-0 flex-1 overflow-y-auto p-4 lg:p-6" id="main">
                {children}
              </main>
            </div>
            <ToastProvider />
          </div>
        </PendingWorkProvider>
      </QueryProvider>
    </SidebarProvider>
  );
}
