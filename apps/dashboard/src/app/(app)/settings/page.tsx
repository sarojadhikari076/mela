import {
  CardContent,
  CardHeader,
  CardRoot,
  CardTitle,
  Input,
  Label,
  TextField,
} from '@heroui/react';
import { getReadiness } from '@ticketpulse/api-client';
import { PAYOUT_EDITOR_ROLES, VAT_EDITOR_ROLES } from '@ticketpulse/contracts';
import { SystemStatus, SystemStatusSkeleton } from '@ticketpulse/ui';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { PayoutsCard } from '../../../components/payouts-card';
import { PageHeader } from '../../../components/shell/page-header';
import { VatSettingsForm } from '../../../components/vat-settings-form';
import { getApiClient } from '../../../lib/api';
import { ROLE_LABELS } from '../../../lib/roles';
import {
  getActiveMembership,
  getOrganizationPayouts,
  getOrganizationVat,
} from '../../../lib/session';

export const metadata: Metadata = { title: 'Settings · TicketPulse' };

async function LiveSystemStatus() {
  await connection();

  return <SystemStatus readiness={await getReadiness(getApiClient())} />;
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ stripe?: string }>;
}) {
  const { stripe } = await searchParams;
  const organization = await getActiveMembership();
  const vat = organization && (await getOrganizationVat(organization.id));
  const payouts = organization && (await getOrganizationPayouts(organization.id));

  const fields = [
    { label: 'Organisation name', value: organization?.name },
    { label: 'Public page', value: `ticketpulse.co.uk/o/${organization?.slug ?? ''}` },
    { label: 'Your role', value: organization && ROLE_LABELS[organization.role] },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" description="Your organisation's details." />
      <CardRoot>
        <CardContent className="flex flex-col gap-4">
          {fields.map(({ label, value }) => (
            <TextField key={label} fullWidth isReadOnly value={value ?? ''}>
              <Label>{label}</Label>
              <Input />
            </TextField>
          ))}
        </CardContent>
      </CardRoot>
      {organization && payouts && (
        <PayoutsCard
          organizationId={organization.id}
          payouts={payouts}
          canEdit={PAYOUT_EDITOR_ROLES.some((role) => role === organization.role)}
          hasReturned={stripe === 'returned'}
          hasExpired={stripe === 'expired'}
        />
      )}
      {organization && vat && (
        <CardRoot>
          <CardHeader>
            <CardTitle>VAT</CardTitle>
          </CardHeader>
          <CardContent>
            <VatSettingsForm
              organizationId={organization.id}
              settings={vat}
              canEdit={VAT_EDITOR_ROLES.some((role) => role === organization.role)}
            />
          </CardContent>
        </CardRoot>
      )}
      <Suspense fallback={<SystemStatusSkeleton />}>
        <LiveSystemStatus />
      </Suspense>
    </div>
  );
}
