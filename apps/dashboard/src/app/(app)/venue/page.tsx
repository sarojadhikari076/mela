import { FileText, LayoutCells, Tag } from '@gravity-ui/icons';
import { includesLine, roleCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { HallsTab } from '../../../components/venue/halls-tab';
import { PricesTab } from '../../../components/venue/prices-tab';
import { TermsForm } from '../../../components/venue/terms-form';
import { VenueSetupStrip } from '../../../components/venue/venue-setup-strip';
import { getActiveMembership } from '../../../lib/server/session';
import { getVenueSetup } from '../../../lib/server/venue';
import { Panel } from '../../../shared/panel';
import { PageHeader } from '../../../shared/shell/page-header';
import { UrlTabs } from '../../../shared/url-tabs';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('venue');

  return { title: `${t('title')} · Mela` };
}

const TAB_ICON = 'size-4';

/**
 * A venue's halls, shifts, price card and terms (doc 22, P1b), phone first: three tabs a manager
 * can thumb between, each a stack of short lists. Only for an organisation that offers a venue
 * (decision 670), and changed only by owners and admins (decision 671).
 */
type VenuePageProps = { searchParams: Promise<{ setup?: string; tab?: string }> };

export default async function VenuePage({ searchParams }: VenuePageProps) {
  const organization = await getActiveMembership();

  if (!organization || !includesLine(organization.offers, 'venue')) {
    notFound();
  }

  const [t, setup] = await Promise.all([getTranslations('venue'), getVenueSetup(organization.id)]);

  if (!setup) {
    notFound();
  }

  const canEdit = roleCan(organization.role, 'write', 'Hall');
  const props = { organizationId: organization.id, setup, canEdit };
  const query = await searchParams;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader description={t(canEdit ? 'description' : 'readOnly')} title={t('title')} />
      {/* A new venue arrives from setup or the home card with its three steps above the tabs. */}
      {query.setup === '1' && canEdit && (
        <VenueSetupStrip setup={setup} tab={query.tab ?? 'halls'} />
      )}
      <UrlTabs
        fallback="halls"
        label={t('tabs.label')}
        tabs={[
          {
            id: 'halls',
            label: t('tabs.halls'),
            icon: <LayoutCells aria-hidden className={TAB_ICON} />,
            content: <HallsTab {...props} />,
          },
          {
            id: 'prices',
            label: t('tabs.prices'),
            icon: <Tag aria-hidden className={TAB_ICON} />,
            content: <PricesTab {...props} />,
          },
          {
            id: 'terms',
            label: t('tabs.terms'),
            icon: <FileText aria-hidden className={TAB_ICON} />,
            content: (
              <Panel
                className="max-w-3xl"
                description={t('terms.description')}
                title={t('terms.title')}
              >
                <TermsForm canEdit={canEdit} organizationId={organization.id} terms={setup.terms} />
              </Panel>
            ),
          },
        ]}
      />
    </div>
  );
}
