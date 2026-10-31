import { getReadiness } from '@ticketpulse/api-client';
import { SystemStatus, SystemStatusSkeleton } from '@ticketpulse/ui';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { PageHeader } from '../../components/shell/page-header';
import { getApiClient } from '../../lib/api';
import { getCurrentUser } from '../../lib/session';

async function LiveSystemStatus() {
  await connection();

  return <SystemStatus readiness={await getReadiness(getApiClient())} />;
}

export default async function DashboardPage() {
  const user = await getCurrentUser();

  return (
    <div className="flex max-w-xl flex-col gap-8">
      <PageHeader
        title={`Welcome, ${user?.name.split(/\s+/)[0] ?? ''}`}
        description="You're signed in. Setting up your organisation comes next."
      />

      <Suspense fallback={<SystemStatusSkeleton />}>
        <LiveSystemStatus />
      </Suspense>
    </div>
  );
}
