import { Heading, ToastProvider } from '@heroui/react';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { UserMenu } from '../../components/user-menu';
import { getCurrentUser } from '../../lib/session';

/** Everything in this group needs a session. The API is what enforces it. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();

  if (!user) {
    redirect('/sign-in');
  }

  return (
    <>
      <header className="flex items-center justify-between gap-4 border-b border-separator px-4 py-2">
        <Heading level={2} className="text-base">
          TicketPulse
        </Heading>
        <UserMenu name={user.name} email={user.email} />
      </header>
      {children}
      <ToastProvider />
    </>
  );
}
