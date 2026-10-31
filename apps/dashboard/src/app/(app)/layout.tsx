import { ToastProvider } from '@heroui/react';
import { Logo } from '@ticketpulse/ui';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { CommandPalette } from '../../components/shell/command-palette';
import { MobileNav } from '../../components/shell/mobile-nav';
import { NavLinks } from '../../components/shell/nav-links';
import { OrganizationSwitcher } from '../../components/shell/organization-switcher';
import { UserMenu } from '../../components/user-menu';
import { getActiveMembership, getCurrentUser, getMemberships } from '../../lib/session';

/** Everything in this group needs a session. The API is what enforces it. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();

  if (!user) {
    redirect('/sign-in');
  }

  const [memberships, active] = await Promise.all([getMemberships(), getActiveMembership()]);

  if (!active) {
    redirect('/organizations/new');
  }

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 border-r border-separator p-4 lg:flex">
        <div className="px-3 pt-1">
          <Logo />
        </div>
        <OrganizationSwitcher organizations={memberships} activeId={active.id} />
        <NavLinks />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-separator bg-background px-4 py-2">
          <div className="flex items-center gap-2 lg:hidden">
            <MobileNav organizations={memberships} activeId={active.id} />
            <Logo />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <CommandPalette />
            <UserMenu name={user.name} email={user.email} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 lg:px-8">{children}</main>
      </div>

      <ToastProvider />
    </div>
  );
}
