import { ToastProvider } from '@heroui/react';
import { Logo } from '@mela/ui';
import type { ReactNode } from 'react';

import { UserMenu } from './user-menu';

export type BareShellProps = { name: string; email: string; children: ReactNode };

/**
 * A person's own pages for someone who belongs to no organisation yet: there is no sidebar to
 * draw, because everything in it belongs to one. With an organisation, the same pages sit in the
 * dashboard's shell like every other.
 */
export function BareShell({ name, email, children }: BareShellProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 px-4 py-2">
        <Logo />
        <UserMenu email={email} name={name} />
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-8 lg:py-12" id="main">
        {children}
      </main>
      <ToastProvider />
    </div>
  );
}
