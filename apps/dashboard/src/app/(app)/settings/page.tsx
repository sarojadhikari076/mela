import { CircleInfo, CreditCard, Percent, Server } from '@gravity-ui/icons';
import { getApiClient, getReadiness } from '@ticketpulse/api-client';
import {
  ORGANIZATION_ROLE_LABELS,
  PAYOUT_EDITOR_ROLES,
  VAT_EDITOR_ROLES,
} from '@ticketpulse/contracts';
import { SystemStatus, SystemStatusSkeleton } from '@ticketpulse/ui';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { PayoutsCard } from '../../../components/settings/payouts-card';
import { VatSettingsForm } from '../../../components/settings/vat-settings-form';
import {
  getActiveMembership,
  getOrganizationPayouts,
  getOrganizationVat,
} from '../../../lib/server/session';
import { Fact } from '../../../shared/fact';
import { Panel } from '../../../shared/panel';
import { PageHeader } from '../../../shared/shell/page-header';
import { UrlTabs } from '../../../shared/url-tabs';

export const metadata: Metadata = { title: 'Settings · TicketPulse' };

const TAB_ICON = 'size-4';

async function LiveSystemStatus() {
  await connection();

  return <SystemStatus readiness={await getReadiness(getApiClient())} />;
}

export type SettingsPageProps = {
  searchParams: Promise<{ stripe?: string }>;
};

export default async function SettingsPage({ searchParams }: SettingsPageProps) {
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
            <Fact layout="beside" label="Name">
              {organization?.name}
            </Fact>
            {/*
              The slug alone, not ticketpulse.co.uk/o/<slug>: doc 05 reserves that address for the
              organiser profile, and until that page exists, showing it hands every organiser a
              link that can't be opened.
            */}
            <Fact layout="beside" label="Web address">
              {organization?.slug}
            </Fact>
            <Fact layout="beside" label="Your role">
              {organization && ORGANIZATION_ROLE_LABELS[organization.role]}
            </Fact>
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
