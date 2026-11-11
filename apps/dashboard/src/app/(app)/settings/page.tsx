import { CircleInfo, CreditCard, Percent, Server } from '@gravity-ui/icons';
import { getApiClient, getReadiness } from '@mela/api-client';
import { CURRENCY_NAMES, ORGANIZATION_ROLE_LABELS, roleCan } from '@mela/contracts';
import { SystemStatus, SystemStatusSkeleton } from '@mela/ui';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { BrandColorForm } from '../../../components/settings/brand-color-form';
import { OrganizationCurrencyForm } from '../../../components/settings/organization-currency-form';
import { OrganizationNameForm } from '../../../components/settings/organization-name-form';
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

export const metadata: Metadata = { title: 'Settings · Mela' };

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
  const [vat, payouts] = organization
    ? await Promise.all([
        getOrganizationVat(organization.id),
        getOrganizationPayouts(organization.id),
      ])
    : [null, null];

  const tabs = [
    {
      id: 'general',
      label: 'General',
      icon: <CircleInfo aria-hidden className={TAB_ICON} />,
      content: (
        <Panel className="max-w-3xl" title="Organisation">
          <div className="flex flex-col gap-6">
            {organization && roleCan(organization.role, 'write', 'Organization') ? (
              <>
                <OrganizationNameForm name={organization.name} organizationId={organization.id} />
                <OrganizationCurrencyForm
                  currency={organization.currency}
                  organizationId={organization.id}
                />
              </>
            ) : (
              <dl className="flex flex-col gap-4">
                <Fact layout="beside" label="Name">
                  {organization?.name}
                </Fact>
                <Fact layout="beside" label="Currency">
                  {organization && CURRENCY_NAMES[organization.currency]}
                </Fact>
              </dl>
            )}
            <dl className="flex flex-col gap-4">
              {/*
                The slug alone, not melatickets.com/o/<slug>: doc 05 reserves that address for the
                organiser profile, and until that page exists, showing it hands every organiser a
                link that can't be opened. It never changes with the name, because links to an
                address that moves break.
              */}
              <Fact layout="beside" label="Web address">
                {organization?.slug}
              </Fact>
              <Fact layout="beside" label="Your role">
                {organization && ORGANIZATION_ROLE_LABELS[organization.role]}
              </Fact>
            </dl>
            {organization && (
              <BrandColorForm
                brandColor={organization.brandColor}
                canEdit={roleCan(organization.role, 'write', 'Organization')}
                organizationId={organization.id}
              />
            )}
          </div>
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
                  canEdit={roleCan(organization.role, 'write', 'PayoutAccount')}
                  currency={organization.currency}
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
                  canEdit={roleCan(organization.role, 'write', 'VatSettings')}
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
