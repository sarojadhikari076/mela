import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { getCurrentUser } from '../../lib/session';

export default async function AuthLayout({ children }: { children: ReactNode }) {
  if (await getCurrentUser()) {
    redirect('/');
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-16">
      {children}
    </main>
  );
}
