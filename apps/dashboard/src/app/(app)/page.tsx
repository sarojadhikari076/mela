import { getReadiness } from '@ticketpulse/api-client';
import { SystemStatus, SystemStatusSkeleton } from '@ticketpulse/ui';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { PageHeader } from '../../components/shell/page-header';
import { getApiClient } from '../../lib/api';
import { getActiveMembership, getCurrentUser } from '../../lib/session';

async function LiveSystemStatus() {
  await connection();

  return <SystemStatus readiness={await getReadiness(getApiClient())} />;
}

export default async function DashboardPage() {
  const [user, organization] = await Promise.all([getCurrentUser(), getActiveMembership()]);

  return (
    <div className="flex max-w-xl flex-col gap-8">
      <PageHeader
        title={`Welcome, ${user?.name.split(/\s+/)[0] ?? ''}`}
        description={`You're managing ${organization?.name ?? 'your organisation'}.`}
      />

      <Suspense fallback={<SystemStatusSkeleton />}>
        <LiveSystemStatus />
      </Suspense>
    </div>
  );
}
