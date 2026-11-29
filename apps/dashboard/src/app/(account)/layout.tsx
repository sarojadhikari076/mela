import { ToastProvider } from '@heroui/react';
import { Logo, PendingWorkProvider } from '@mela/ui';
import NextLink from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { StepUpHost } from '../../components/security/step-up';
import { signInReturningHere } from '../../lib/server/return-path';
import { getActiveMembership, getCurrentUser } from '../../lib/server/session';
import { QueryProvider } from '../../shared/query/query-provider';
import { ShellUnavailable } from '../../shared/shell/shell-unavailable';
import { UserMenu } from '../../shared/shell/user-menu';

export type AccountLayoutProps = { children: ReactNode };

/**
 * The person's own pages, whoever they work for or before they work for anyone (ADR 0015): their
 * account's settings, and the welcome that asks someone with no organisation to set one up. A slim
 * frame, the mark home and their menu, since nothing here belongs to an organisation.
 */
export default async function AccountLayout({ children }: AccountLayoutProps) {
  // A read that fails for the network's sake keeps a frame, with a retry (UX-13).
  const user = await getCurrentUser().catch(() => undefined);

  if (user === undefined) {
    return <ShellUnavailable />;
  }

  if (!user) {
    redirect(await signInReturningHere());
  }

  const [active, t] = await Promise.all([
    getActiveMembership().catch(() => null),
    getTranslations('nav'),
  ]);

  return (
    <QueryProvider>
      <PendingWorkProvider>
        <div className="flex min-h-dvh flex-col">
          <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-separator px-4 lg:px-6">
            <NextLink
              aria-label={t('melaHome')}
              className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-focus"
              href="/"
            >
              <Logo />
            </NextLink>
            <UserMenu
              doorUrl={process.env.DOOR_URL ?? ''}
              email={user.email}
              name={user.name}
              platformRole={user.platformRole}
              role={active?.role}
            />
          </header>
          <main
            className="@container/page mx-auto w-full max-w-5xl flex-1 px-4 py-6 lg:px-6 lg:py-8"
            id="main"
          >
            {children}
          </main>
          <StepUpHost />
          <ToastProvider />
        </div>
      </PendingWorkProvider>
    </QueryProvider>
  );
}
