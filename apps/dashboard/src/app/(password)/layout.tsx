import type { ReactNode } from 'react';

import { AuthShell } from '../../components/auth/auth-shell';

export type PasswordLayoutProps = { children: ReactNode };

/**
 * Open whether or not someone is signed in, unlike sign-in. A reset link opened in a signed-in
 * browser must still work, and a redirect would carry its token along in the fragment.
 */
export default function PasswordLayout({ children }: PasswordLayoutProps) {
  return <AuthShell>{children}</AuthShell>;
}
