import { Heading, Paragraph } from '@heroui/react';
import { getReadiness } from '@ticketpulse/api-client';
import { SystemStatus, SystemStatusSkeleton } from '@ticketpulse/ui';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { getApiClient } from '../../lib/api';
import { getCurrentUser } from '../../lib/session';

async function LiveSystemStatus() {
  await connection();

  return <SystemStatus readiness={await getReadiness(getApiClient())} />;
}

export default async function DashboardPage() {
  const user = await getCurrentUser();

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-8 px-4 py-16">
      <div className="flex flex-col gap-2">
        <Heading level={1}>Welcome, {user?.name.split(/\s+/)[0]}</Heading>
        <Paragraph>You&apos;re signed in. Setting up your organisation comes next.</Paragraph>
      </div>

      <Suspense fallback={<SystemStatusSkeleton />}>
        <LiveSystemStatus />
      </Suspense>
    </main>
  );
}
