import { ToastProvider } from '@heroui/react';
import { Logo } from '@mela/ui';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { signInReturningHere } from '../../lib/server/return-path';
import { getCurrentUser } from '../../lib/server/session';
import { UserMenu } from '../../shared/shell/user-menu';

export type AccountLayoutProps = { children: ReactNode };

/**
 * The person's own account, outside the organisation's shell, so someone who must set up 2FA
 * first can reach it.
 */
export default async function AccountLayout({ children }: AccountLayoutProps) {
  const user = await getCurrentUser();

  if (!user) {
    redirect(await signInReturningHere());
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 px-4 py-2">
        <Logo />
        <UserMenu name={user.name} email={user.email} />
      </header>
      <main
        className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8 lg:py-12"
        id="main"
      >
        {children}
      </main>
      <ToastProvider />
    </div>
  );
}
