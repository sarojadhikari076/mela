import { includesLine, roleCan, taxRulesFor } from '@mela/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { VatSettingsForm } from '../../../../components/settings/vat-settings-form';
import { getActiveMembership, getOrganizationVat } from '../../../../lib/server/session';
import { ActionLink } from '../../../../shared/action-link';
import { Panel } from '../../../../shared/panel';
import { ForbiddenSection } from '../../../../shared/shell/empty-section';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings.pages');

  return { title: `${t('tax')} · Mela` };
}

/** VAT in the UK's terms, or a PAN and VAT in Nepal's (decisions 467 and 572). */
export default async function TaxPage() {
  const [t, organization] = await Promise.all([getTranslations('settings'), getActiveMembership()]);
  const rules = organization ? taxRulesFor(organization.currency) : null;

  if (
    !organization ||
    !rules ||
    rules.country === 'OTHER' ||
    !roleCan(organization.role, 'read', 'VatSettings')
  ) {
    return <ForbiddenSection emptyTitle={t('forbidden')} level={2} title={t('pages.tax')} />;
  }

  const vat = await getOrganizationVat(organization.id);

  if (!vat) {
    return <ForbiddenSection emptyTitle={t('forbidden')} level={2} title={t('pages.tax')} />;
  }
  // Nepal's entertainment tax is a report from what was sold, so it lives with Finance.
  const hasEntertainmentTax =
    rules.country === 'NEPAL' && includesLine(organization.offers, 'tickets');

  return (
    <Panel
      action={
        hasEntertainmentTax && (
          <ActionLink href="/finance/entertainment-tax">{t('vat.entertainmentTax')}</ActionLink>
        )
      }
      className="max-w-3xl"
      title={rules.country === 'NEPAL' ? t('vat.nepal.title') : t('vat.title')}
    >
      <VatSettingsForm
        canEdit={roleCan(organization.role, 'write', 'VatSettings')}
        currency={organization.currency}
        organizationId={organization.id}
        settings={vat}
      />
    </Panel>
  );
}
