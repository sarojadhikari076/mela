import { ArrowLeft, ShieldCheck } from '@gravity-ui/icons';
import { needsPlatformTwoFactor } from '@mela/contracts';
import { StatusScreen } from '@mela/ui';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../../../lib/server/session';
import { ButtonLink } from '../../../../shared/button-link';

export const metadata: Metadata = { title: 'Two-step verification · Platform · Mela' };

/**
 * Where a console read lands when the API refuses it for want of a second step (decision 907).
 * Production always asks staff for one, and local machines don't, so this is the console's first
 * page for anyone fresh from a live seed. The layout has already turned away everyone but staff.
 */
export default async function PlatformTwoStepPage() {
  const user = await getCurrentUser();

  if (user && !needsPlatformTwoFactor(user)) {
    redirect('/platform');
  }

  return (
    <StatusScreen
      actions={
        <>
          <ButtonLink href="/account/security">
            <ShieldCheck aria-hidden />
            Set up two-step verification
          </ButtonLink>
          <ButtonLink href="/" variant="secondary">
            <ArrowLeft aria-hidden />
            Organiser dashboard
          </ButtonLink>
        </>
      }
      code="403"
      isFullPage={false}
      title="Set up two-step verification to use the console"
    >
      The console shows every organisation’s orders, people and payouts, so Mela staff who sign in
      with a password need a code from an authenticator app as well. Set one up in your account,
      then come back here.
    </StatusScreen>
  );
}
