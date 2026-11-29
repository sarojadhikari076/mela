import { Chip, ToastProvider, Tooltip } from '@heroui/react';
import { needsPlatformTwoFactor, PLATFORM_ROLE_LABELS } from '@mela/contracts';
import { messageFormats } from '@mela/i18n';
import { PendingWorkProvider } from '@mela/ui';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';

import { PlatformNav } from '../../../components/platform/platform-nav';
import { StepUpHost } from '../../../components/security/step-up';
import { en } from '../../../i18n/messages';
import { SIDEBAR_COOKIE } from '../../../lib/navigation';
import { getPlatformEvents } from '../../../lib/server/platform';
import { signInReturningHere } from '../../../lib/server/return-path';
import { getCurrentUser } from '../../../lib/server/session';
import { DesktopSidebar } from '../../../shared/shell/sidebar';
import { SidebarBrand } from '../../../shared/shell/sidebar-brand';
import { SidebarProvider } from '../../../shared/shell/sidebar-state';
import { TopBar } from '../../../shared/shell/top-bar';
import { UserMenu } from '../../../shared/shell/user-menu';

export const metadata: Metadata = { title: 'Platform · Mela', robots: { index: false } };

export type PlatformLayoutProps = { children: ReactNode };

/**
 * Mela's own back office, for its staff, outside any organisation. Anyone else gets Not
 * found, as the API answers them, so the console's address tells an outsider nothing.
 */
export default async function PlatformLayout({ children }: PlatformLayoutProps) {
  const user = await getCurrentUser();

  if (!user) {
    redirect(await signInReturningHere());
  }

  if (!user.platformRole) {
    notFound();
  }

  const [cookieStore, review] = await Promise.all([
    cookies(),
    // Until the session passes two-step the API answers nothing here, and the page says so (907).
    needsPlatformTwoFactor(user)
      ? null
      : // `listed` matters: an event nobody asked to list is not waiting for anyone (decision 307).
        getPlatformEvents({
          page: 1,
          pageSize: 1,
          status: 'PUBLISHED',
          discovery: 'PENDING',
          listed: 'yes',
        }).catch(() => null),
  ]);
  const navigation = <PlatformNav reviewCount={review?.total ?? 0} />;

  // Mela's own console stays English whatever the account reads the dashboard in (decision 442),
  // shared pieces such as the sidebar and the charts included.
  return (
    <NextIntlClientProvider formats={messageFormats('en')} locale="en" messages={en}>
      <div className="contents" lang="en-GB">
        <SidebarProvider defaultCollapsed={cookieStore.get(SIDEBAR_COOKIE)?.value === 'collapsed'}>
          <PendingWorkProvider>
            <div className="flex h-dvh overflow-hidden">
              <DesktopSidebar
                footer={
                  <UserMenu
                    email={user.email}
                    name={user.name}
                    platformRole={user.platformRole}
                    shape="block"
                  />
                }
                header={<SidebarBrand />}
              >
                {navigation}
              </DesktopSidebar>

              <div className="flex min-w-0 flex-1 flex-col">
                <TopBar
                  badge={
                    <Tooltip delay={300}>
                      <Tooltip.Trigger
                        className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-focus"
                        tabIndex={0}
                      >
                        <Chip color="danger" size="sm" variant="soft">
                          {PLATFORM_ROLE_LABELS[user.platformRole]}
                        </Chip>
                      </Tooltip.Trigger>
                      <Tooltip.Content>Every change here is logged.</Tooltip.Content>
                    </Tooltip>
                  }
                  navigation={navigation}
                >
                  <div className="lg:hidden">
                    <UserMenu
                      email={user.email}
                      name={user.name}
                      platformRole={user.platformRole}
                    />
                  </div>
                </TopBar>

                <main
                  className="@container/page min-h-0 flex-1 overflow-y-auto p-4 lg:p-6"
                  id="main"
                >
                  {children}
                </main>
              </div>

              <StepUpHost />
              <ToastProvider />
            </div>
          </PendingWorkProvider>
        </SidebarProvider>
      </div>
    </NextIntlClientProvider>
  );
}
