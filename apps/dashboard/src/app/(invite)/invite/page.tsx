import { Logo } from '@ticketpulse/ui';
import type { Metadata } from 'next';

import { InvitationPanel } from '../../../components/team/invitation-panel';
import { getCurrentUser } from '../../../lib/server/session';

export const metadata: Metadata = { title: 'Your invitation · TicketPulse' };

/** Outside the app group, because someone new has no organisation yet and would be sent to setup. */
export default async function InvitePage() {
  const user = await getCurrentUser();

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-sm flex-col gap-8">
        <Logo />
        <InvitationPanel signedInEmail={user?.email ?? null} />
      </div>
    </main>
  );
}
