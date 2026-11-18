import { Paragraph } from '@heroui/react';
import { entertainmentTaxQuerySchema, type EntertainmentTaxQuery } from '@mela/contracts';
import { formatDateIn, formatMoney } from '@mela/i18n';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { EntertainmentTaxControls } from '../../../../components/tax/entertainment-tax-controls';
import { EntertainmentTaxDownload } from '../../../../components/tax/entertainment-tax-download';
import { EntertainmentTaxTable } from '../../../../components/tax/entertainment-tax-table';
import { FinanceHeader } from '../../../../components/tax/finance-header';
import { getActiveMembership } from '../../../../lib/server/session';
import { getEntertainmentTax } from '../../../../lib/server/tax';
import { Kpi, KpiGroup } from '../../../../shared/charts/kpi';
import { ListScope } from '../../../../shared/data/list-scope';
import { Panel } from '../../../../shared/panel';
import { ForbiddenSection } from '../../../../shared/shell/empty-section';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('entertainmentTax');

  return { title: `${t('title')} · Mela` };
}

type Param = string | string[] | undefined;

export type EntertainmentTaxPageProps = {
  searchParams: Promise<{ from?: Param; to?: Param; rate?: Param }>;
};

const one = (value: Param) => (Array.isArray(value) ? value[0] : value);

/** The address's days and rate as the API takes them, or none where one doesn't read. */
function readQuery({ from, to, rate }: Awaited<EntertainmentTaxPageProps['searchParams']>) {
  const percent = Number(one(rate));
  const parsed = entertainmentTaxQuerySchema.safeParse({
    from: one(from),
    to: one(to),
    rateBp:
      one(rate) === undefined || Number.isNaN(percent) ? undefined : Math.round(percent * 100),
  });

  return parsed.success ? parsed.data : ({} satisfies EntertainmentTaxQuery);
}

/**
 * What the organiser's admissions owe the municipality, event by event (decision 469): the
 * tickets they kept, at their price after discounts and without VAT or Mela's fees, at a rate
 * they can change until an accountant has confirmed theirs.
 */
export default async function EntertainmentTaxPage({ searchParams }: EntertainmentTaxPageProps) {
  const [t, language] = await Promise.all([getTranslations('entertainmentTax'), getLocale()]);
  const organization = await getActiveMembership();
  const query = readQuery(await searchParams);
  const report = organization && (await getEntertainmentTax(organization.id, query));

  if (!organization || !report) {
    return (
      <ForbiddenSection
        description={t('description')}
        emptyTitle={t('forbidden')}
        header={<FinanceHeader currency={organization?.currency ?? ''} />}
        title={t('title')}
      />
    );
  }

  const percent = String(report.rateBp / 100);

  return (
    <ListScope>
      <div className="flex flex-col gap-6">
        <FinanceHeader
          actions={<EntertainmentTaxDownload organizationId={organization.id} query={query} />}
          currency={organization.currency}
        />
        <Paragraph className="text-muted">{t('description')}</Paragraph>
        <EntertainmentTaxControls
          from={query.from ?? ''}
          ratePercent={percent}
          to={query.to ?? ''}
        />
        <KpiGroup columns={3}>
          <Kpi label={t('tickets')} value={String(report.total.tickets)} />
          <Kpi label={t('admissions')} value={formatMoney(report.total.admissions)} />
          <Kpi
            detail={t('rateNote', { rate: percent })}
            label={t('tax')}
            value={formatMoney(report.total.tax)}
          />
        </KpiGroup>
        <Panel title={t('byEvent')}>
          <EntertainmentTaxTable
            rows={report.lines.map((line) => ({
              ...line,
              firstShow: formatDateIn(line.event.startsAt, { language }),
              admissionsText: formatMoney(line.admissions),
              taxText: formatMoney(line.tax),
            }))}
          />
        </Panel>
      </div>
    </ListScope>
  );
}
