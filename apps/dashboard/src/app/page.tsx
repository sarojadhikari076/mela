import { getReadiness } from '@ticketpulse/api-client';
import { SystemStatus, SystemStatusSkeleton } from '@ticketpulse/ui';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { getApiClient } from '../lib/api';

async function LiveSystemStatus() {
  await connection();

  return <SystemStatus readiness={await getReadiness(getApiClient())} />;
}

export default function DashboardPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-8 px-4 py-16">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-muted">Organiser tools arrive in Phase 2.</p>
      </header>

      <Suspense fallback={<SystemStatusSkeleton />}>
        <LiveSystemStatus />
      </Suspense>
    </main>
  );
}
