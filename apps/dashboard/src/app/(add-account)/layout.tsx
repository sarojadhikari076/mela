import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { AuthShell } from '../../components/auth/auth-shell';
import { getCurrentUser } from '../../lib/server/session';

export type AddAccountLayoutProps = { children: ReactNode };

/**
 * Signing in another account beside the one already signed in, so the account menu can switch
 * between them (decision 615). The mirror of `(auth)`'s layout: only for someone signed in.
 */
export default async function AddAccountLayout({ children }: AddAccountLayoutProps) {
  if (!(await getCurrentUser())) {
    redirect('/sign-in');
  }

  return <AuthShell>{children}</AuthShell>;
}
