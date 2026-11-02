import { CHECKIN_ROLES } from '@ticketpulse/contracts';
import { Logo } from '@ticketpulse/ui';
import type { Metadata, Viewport } from 'next';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { getActiveMembership, getCurrentUser } from '../../lib/session';

export const metadata: Metadata = {
  title: 'Scanner · TicketPulse',
  appleWebApp: { capable: true, title: 'Scanner', statusBarStyle: 'black' },
};

export const viewport: Viewport = { themeColor: '#000000' };

/** Always dark, whatever the dashboard's theme, because it's held up at a door at night. */
export default async function ScanLayout({ children }: { children: ReactNode }) {
  if (!(await getCurrentUser())) {
    redirect('/sign-in');
  }

  const active = await getActiveMembership();

  if (!active) {
    redirect('/organizations/new');
  }

  return (
    <div className="dark flex min-h-dvh flex-col bg-black text-white" data-theme="dark">
      {CHECKIN_ROLES.some((role) => role === active.role) ? (
        children
      ) : (
        <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
          <Logo />
          <p>Your role can’t scan tickets. Ask an owner or admin to change it.</p>
        </main>
      )}
    </div>
  );
}
