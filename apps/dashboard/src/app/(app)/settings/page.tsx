import { roleCan, type Membership } from '@mela/contracts';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { ShowSetupSteps } from '../../../components/onboarding/hide-setup-steps';
import { GeneralSettingsForm } from '../../../components/settings/general-settings-form';
import { hasEventsToCome } from '../../../lib/server/event-directory';
import { getReadiness } from '../../../lib/server/readiness';
import { getActiveMembership } from '../../../lib/server/session';
import { Fact } from '../../../shared/fact';
import { Panel } from '../../../shared/panel';
import { LEGACY_SETTINGS_TABS, SETTINGS_HREFS } from '../../../shared/settings/settings-pages';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings');

  return { title: `${t('title')} · Mela` };
}

export type SettingsPageProps = {
  searchParams: Promise<{ tab?: string; stripe?: string }>;
};

/** Stripe's two ways back, which the payments page explains. */
const STRIPE_RETURNS = new Set(['returned', 'expired']);

/**
 * Addresses from before decision 841, in emails already sent and in Stripe accounts made then,
 * go to the page each meant.
 */
function followOldAddress({ tab, stripe }: Awaited<SettingsPageProps['searchParams']>) {
  if (stripe !== undefined && STRIPE_RETURNS.has(stripe)) {
    redirect(`${SETTINGS_HREFS.payments}?stripe=${stripe}`);
  }

  const page = tab === undefined ? undefined : LEGACY_SETTINGS_TABS[tab];

  if (page !== undefined && page !== 'general') {
    redirect(SETTINGS_HREFS[page]);
  }
}

type GeneralFactsProps = { organization: Membership };

/** What a member who can't change the organisation still needs to know about it. */
async function GeneralFacts({ organization }: GeneralFactsProps) {
  const [t, currencies, offers] = await Promise.all([
    getTranslations('settings.general'),
    getTranslations('currencies'),
    getTranslations('offers'),
  ]);

  return (
    <dl className="flex flex-col gap-4">
      <Fact layout="beside" label={t('name')}>
        {organization.name}
      </Fact>
      <Fact layout="beside" label={t('currency')}>
        {currencies(organization.currency)}
      </Fact>
      <Fact layout="beside" label={offers('label')}>
        {offers(`options.${organization.offers}`)}
      </Fact>
    </dl>
  );
}

export default async function GeneralSettingsPage({ searchParams }: SettingsPageProps) {
  followOldAddress(await searchParams);

  const [t, organization] = await Promise.all([getTranslations('settings'), getActiveMembership()]);

  // The layout has already sent anyone with no organisation to make one.
  if (!organization) {
    return null;
  }

  const canWrite = roleCan(organization.role, 'write', 'Organization');
  const [readiness, isTicketsLocked] = await Promise.all([
    getReadiness(organization.id).catch(() => null),
    canWrite && hasEventsToCome(organization.id),
  ]);

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Panel title={t('pages.general')}>
        <div className="flex flex-col gap-6">
          {canWrite ? (
            <GeneralSettingsForm hasEventsToCome={isTicketsLocked} organization={organization} />
          ) : (
            <GeneralFacts organization={organization} />
          )}
          <dl className="flex flex-col gap-4">
            {/*
              The slug alone, not melatickets.com/o/<slug>: an address that moves breaks every
              link to it, so it never changes with the name.
            */}
            <Fact layout="beside" label={t('general.webAddress')}>
              {organization.slug}
            </Fact>
          </dl>
        </div>
      </Panel>
      {/* A member who hid the home's setup steps can bring them back from here (765). */}
      {readiness?.hiddenAt != null && <ShowSetupSteps organizationId={organization.id} />}
    </div>
  );
}
