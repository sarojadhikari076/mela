import { CircleInfo, CreditCard, Percent, Server } from '@gravity-ui/icons';
import { getReadiness } from '@ticketpulse/api-client';
import { PAYOUT_EDITOR_ROLES, VAT_EDITOR_ROLES } from '@ticketpulse/contracts';
import { SystemStatus, SystemStatusSkeleton } from '@ticketpulse/ui';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Suspense, type ReactNode } from 'react';

import { Panel } from '../../../components/panel';
import { PayoutsCard } from '../../../components/payouts-card';
import { PageHeader } from '../../../components/shell/page-header';
import { UrlTabs } from '../../../components/url-tabs';
import { VatSettingsForm } from '../../../components/vat-settings-form';
import { getApiClient } from '../../../lib/api';
import { ROLE_LABELS } from '../../../lib/roles';
import {
  getActiveMembership,
  getOrganizationPayouts,
  getOrganizationVat,
} from '../../../lib/session';

export const metadata: Metadata = { title: 'Settings · TicketPulse' };

const TAB_ICON = 'size-4';

async function LiveSystemStatus() {
  await connection();

  return <SystemStatus readiness={await getReadiness(getApiClient())} />;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-6">
      <dt className="text-sm text-muted sm:w-48 sm:shrink-0">{label}</dt>
      <dd className="min-w-0 text-sm font-medium break-words">{children}</dd>
    </div>
  );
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

  const tabs = [
    {
      id: 'general',
      label: 'General',
      icon: <CircleInfo aria-hidden className={TAB_ICON} />,
      content: (
        <Panel className="max-w-3xl" title="Organisation">
          <dl className="flex flex-col gap-4">
            <Fact label="Name">{organization?.name}</Fact>
            <Fact label="Public page">ticketpulse.co.uk/o/{organization?.slug}</Fact>
            <Fact label="Your role">{organization && ROLE_LABELS[organization.role]}</Fact>
          </dl>
        </Panel>
      ),
    },
    ...(organization && payouts
      ? [
          {
            id: 'payouts',
            label: 'Payouts',
            icon: <CreditCard aria-hidden className={TAB_ICON} />,
            content: (
              <div className="max-w-3xl">
                <PayoutsCard
                  canEdit={PAYOUT_EDITOR_ROLES.some((role) => role === organization.role)}
                  hasExpired={stripe === 'expired'}
                  hasReturned={stripe === 'returned'}
                  organizationId={organization.id}
                  payouts={payouts}
                />
              </div>
            ),
          },
        ]
      : []),
    ...(organization && vat
      ? [
          {
            id: 'vat',
            label: 'VAT',
            icon: <Percent aria-hidden className={TAB_ICON} />,
            content: (
              <Panel className="max-w-3xl" title="VAT">
                <VatSettingsForm
                  canEdit={VAT_EDITOR_ROLES.some((role) => role === organization.role)}
                  organizationId={organization.id}
                  settings={vat}
                />
              </Panel>
            ),
          },
        ]
      : []),
    {
      id: 'system',
      label: 'System',
      icon: <Server aria-hidden className={TAB_ICON} />,
      content: (
        <div className="max-w-3xl">
          <Suspense fallback={<SystemStatusSkeleton />}>
            <LiveSystemStatus />
          </Suspense>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" description="Your organisation's details." />
      {/* Stripe sends people back here, so that's the tab they should land on. */}
      <UrlTabs fallback={stripe ? 'payouts' : 'general'} label="Settings" tabs={tabs} />
    </div>
  );
}
