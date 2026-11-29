import { needsPlatformTwoFactor, safeReturnPath } from '@mela/contracts';
import { PageTitle } from '@mela/ui';
import type { Metadata, Route } from 'next';
import { redirect } from 'next/navigation';

import { PlatformStepUp } from '../../../../components/security/platform-step-up';
import { getCurrentUser } from '../../../../lib/server/session';

export const metadata: Metadata = { title: 'Two-step verification · Platform · Mela' };

export type PlatformTwoStepPageProps = { searchParams: Promise<{ next?: string }> };

/**
 * Where a console read lands when the API refuses it for want of two-step (decision 907, ADR
 * 0015): staff signed in by a code pass the authenticator app once a session, setting it up first
 * if they have none, then go back to the page that was refused. Production always asks; local
 * machines don't. The layout has already turned away everyone but staff.
 */
export default async function PlatformTwoStepPage({ searchParams }: PlatformTwoStepPageProps) {
  const [user, { next }] = await Promise.all([getCurrentUser(), searchParams]);
  const back = (safeReturnPath(next) ?? '/platform') as Route;

  if (user && !needsPlatformTwoFactor(user)) {
    redirect(back);
  }

  const isSetUp = user?.twoFactor.enabled === true;

  return (
    <div className="flex max-w-md flex-col gap-4">
      <PageTitle density="app">
        {isSetUp ? 'Confirm it’s you' : 'Set up two-step verification'}
      </PageTitle>
      <PlatformStepUp back={back} kind={isSetUp ? 'verify' : 'set-up'} />
    </div>
  );
}
