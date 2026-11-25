import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { AuthShell } from '../../components/auth/auth-shell';
import { getCurrentUser } from '../../lib/server/session';

export type AuthLayoutProps = { children: ReactNode };

export default async function AuthLayout({ children }: AuthLayoutProps) {
  if (await getCurrentUser()) {
    redirect('/');
  }

  return <AuthShell canChooseLanguage>{children}</AuthShell>;
}
