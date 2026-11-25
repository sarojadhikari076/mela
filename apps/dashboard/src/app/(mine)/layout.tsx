import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { signInReturningHere } from '../../lib/server/return-path';
import { getCurrentUser, getMemberships } from '../../lib/server/session';
import { MineShell } from '../../shared/shell/mine-shell';
import { ShellUnavailable } from '../../shared/shell/shell-unavailable';

export type MineLayoutProps = { children: ReactNode; crumbs: ReactNode };

/**
 * Mine (ADR 0014): the signed-in person's own workspace, whatever organisations they belong to,
 * or none, with their account's settings. Their organisations are a switch away in the same list.
 */
export default async function MineLayout({ children, crumbs }: MineLayoutProps) {
  const user = await getCurrentUser().catch(() => undefined);

  if (user === undefined) {
    return <ShellUnavailable />;
  }

  if (!user) {
    redirect(await signInReturningHere());
  }

  const memberships = await getMemberships().catch(() => null);

  if (!memberships) {
    return <ShellUnavailable />;
  }

  return (
    <MineShell crumbs={crumbs} email={user.email} memberships={memberships} name={user.name}>
      {children}
    </MineShell>
  );
}
