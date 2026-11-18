import { ChartBar, CircleInfo, CreditCard, Globe, Percent } from '@gravity-ui/icons';
import { hasCurrentTerms, includesLine, roleCan, taxRulesFor } from '@mela/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { TermsBanner } from '../../../components/organizations/terms-banner';
import { OrganizerCheckPanel } from '../../../components/payouts/organizer-check-panel';
import { BrandColorForm } from '../../../components/settings/brand-color-form';
import { OrganizationCurrencyForm } from '../../../components/settings/organization-currency-form';
import { OrganizationNameForm } from '../../../components/settings/organization-name-form';
import { OrganizationOffersForm } from '../../../components/settings/organization-offers-form';
import { OrganizationProfileForm } from '../../../components/settings/organization-profile-form';
import { PayoutsCard } from '../../../components/settings/payouts-card';
import { PlanAndLimits } from '../../../components/settings/plan-and-limits';
import { VatSettingsForm } from '../../../components/settings/vat-settings-form';
import { getOrganizerCheck } from '../../../lib/server/ledger';
import {
  getActiveMembership,
  getOrganizationPayouts,
  getOrganizationPublicProfile,
  getOrganizationVat,
  getPlan,
} from '../../../lib/server/session';
import { Fact } from '../../../shared/fact';
import { Panel } from '../../../shared/panel';
import { PageHeader } from '../../../shared/shell/page-header';
import { UrlTabs } from '../../../shared/url-tabs';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings');

  return { title: `${t('title')} · Mela` };
}

const TAB_ICON = 'size-4';

export type SettingsPageProps = {
  searchParams: Promise<{ stripe?: string }>;
};

export default async function SettingsPage({ searchParams }: SettingsPageProps) {
  const { stripe } = await searchParams;
  const t = await getTranslations('settings');
  const roles = await getTranslations('roles');
  const currencies = await getTranslations('currencies');
  const offers = await getTranslations('offers');
  const organization = await getActiveMembership();
  // Mela collects rupees itself and pays organisers out (decision 427), so it checks who they are
  // first (decision 464). Elsewhere Stripe does that, and the card below is all there is.
  const collectsRupees = organization?.currency === 'NPR';
  // A venue is paid by its own families, into its own account (decision 663): no payouts to show.
  const sellsTickets = organization ? includesLine(organization.offers, 'tickets') : false;
  const [vat, payouts, check, plan, profile] = organization
    ? await Promise.all([
        getOrganizationVat(organization.id),
        sellsTickets ? getOrganizationPayouts(organization.id) : null,
        collectsRupees && sellsTickets ? getOrganizerCheck(organization.id) : null,
        getPlan(organization.id).catch(() => null),
        getOrganizationPublicProfile(organization.id),
      ])
    : [null, null, null, null, null];

  const tabs = [
    {
      id: 'general',
      label: t('tabs.general'),
      icon: <CircleInfo aria-hidden className={TAB_ICON} />,
      content: (
        <Panel className="max-w-3xl" title={t('general.title')}>
          <div className="flex flex-col gap-6">
            {organization && roleCan(organization.role, 'write', 'Organization') ? (
              <>
                <OrganizationNameForm name={organization.name} organizationId={organization.id} />
                <OrganizationCurrencyForm
                  currency={organization.currency}
                  organizationId={organization.id}
                />
                <OrganizationOffersForm
                  offers={organization.offers}
                  organizationId={organization.id}
                />
              </>
            ) : (
              <dl className="flex flex-col gap-4">
                <Fact layout="beside" label={t('general.name')}>
                  {organization?.name}
                </Fact>
                <Fact layout="beside" label={t('general.currency')}>
                  {organization && currencies(organization.currency)}
                </Fact>
                <Fact layout="beside" label={offers('label')}>
                  {organization && offers(`options.${organization.offers}`)}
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
              <Fact layout="beside" label={t('general.webAddress')}>
                {organization?.slug}
              </Fact>
              <Fact layout="beside" label={t('general.yourRole')}>
                {organization && roles(organization.role)}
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
    ...(organization && profile
      ? [
          {
            id: 'profile',
            label: t('tabs.profile'),
            icon: <Globe aria-hidden className={TAB_ICON} />,
            content: (
              <Panel
                className="max-w-3xl"
                description={t('profile.description')}
                title={t('profile.title')}
              >
                <OrganizationProfileForm
                  canEdit={roleCan(organization.role, 'write', 'Organization')}
                  organizationId={organization.id}
                  profile={profile}
                />
              </Panel>
            ),
          },
        ]
      : []),
    ...(organization && payouts
      ? [
          {
            id: 'payouts',
            label: t('tabs.payouts'),
            icon: <CreditCard aria-hidden className={TAB_ICON} />,
            content: (
              <div className="flex max-w-3xl flex-col gap-6">
                {check && (
                  <OrganizerCheckPanel
                    canEdit={roleCan(organization.role, 'write', 'PayoutAccount')}
                    check={check}
                    organizationId={organization.id}
                  />
                )}
                {/* Stripe's card, where Stripe pays out. A rupee organiser has the check instead. */}
                {(payouts.isOffered || !check) && (
                  <PayoutsCard
                    canEdit={roleCan(organization.role, 'write', 'PayoutAccount')}
                    currency={organization.currency}
                    hasExpired={stripe === 'expired'}
                    hasReturned={stripe === 'returned'}
                    organizationId={organization.id}
                    payouts={payouts}
                  />
                )}
              </div>
            ),
          },
        ]
      : []),
    // Only where Mela charges VAT: the UK's rules and Nepal's (decisions 467 and 572).
    ...(organization && vat && taxRulesFor(organization.currency).country !== 'OTHER'
      ? [
          {
            id: 'vat',
            label: t('tabs.vat'),
            icon: <Percent aria-hidden className={TAB_ICON} />,
            content: (
              <Panel
                className="max-w-3xl"
                title={
                  taxRulesFor(organization.currency).country === 'NEPAL'
                    ? t('vat.nepal.title')
                    : t('vat.title')
                }
              >
                <VatSettingsForm
                  canEdit={roleCan(organization.role, 'write', 'VatSettings')}
                  currency={organization.currency}
                  organizationId={organization.id}
                  settings={vat}
                />
              </Panel>
            ),
          },
        ]
      : []),
    ...(organization && plan
      ? [
          {
            id: 'plan',
            label: t('tabs.plan'),
            icon: <ChartBar aria-hidden className={TAB_ICON} />,
            content: <PlanAndLimits currency={organization.currency} plan={plan} />,
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} description={t('description')} />
      {organization &&
        roleCan(organization.role, 'write', 'Organization') &&
        !hasCurrentTerms(organization.termsVersion) && (
          <TermsBanner
            organizationId={organization.id}
            termsUrl={`${process.env.WEB_URL ?? ''}/organiser-terms`}
          />
        )}
      {/* Stripe sends people back here, so that's the tab they should land on. */}
      <UrlTabs fallback={stripe ? 'payouts' : 'general'} label={t('tabs.label')} tabs={tabs} />
    </div>
  );
}
