import { Wallet } from '@gravity-ui/icons';
import { ledgerStatementQuerySchema, type LedgerBalance } from '@mela/contracts';
import { formatDateIn, formatDateTimeIn, formatMoney } from '@mela/i18n';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { LedgerDownload } from '../../../components/payouts/ledger-download';
import { LedgerTable } from '../../../components/payouts/ledger-table';
import { readListParams, type ListQuery } from '../../../lib/list-params';
import { readCurrency } from '../../../lib/sales-range';
import { getLedgerStatement, getLedgerSummary } from '../../../lib/server/ledger';
import { getActiveMembership } from '../../../lib/server/session';
import { CurrencyTabs } from '../../../shared/charts/currency-tabs';
import { Kpi, KpiGroup } from '../../../shared/charts/kpi';
import { ListScope } from '../../../shared/data/list-scope';
import { Panel } from '../../../shared/panel';
import { EmptySection, ForbiddenSection } from '../../../shared/shell/empty-section';
import { PageHeader } from '../../../shared/shell/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('payouts');

  return { title: `${t('title')} · Mela` };
}

export type PayoutsPageProps = {
  searchParams: Promise<ListQuery & { currency?: string | string[] }>;
};

/**
 * What Mela owes the organiser for money it collected, and is owed for door sales (decision 463).
 * One currency at a time, because two are never added (decision 431).
 */
export default async function PayoutsPage({ searchParams }: PayoutsPageProps) {
  const [t, language] = await Promise.all([getTranslations('payouts'), getLocale()]);
  const title = t('title');
  const description = t('description');
  const organization = await getActiveMembership();
  const params = await searchParams;
  const summary = organization && (await getLedgerSummary(organization.id));

  if (!organization || !summary) {
    return <ForbiddenSection description={description} emptyTitle={t('forbidden')} title={title} />;
  }

  const currencies = summary.currencies.map(({ currency }) => currency);
  const chosen = readCurrency(params.currency);
  const balance: LedgerBalance | undefined =
    summary.currencies.find(({ currency }) => currency === chosen) ?? summary.currencies[0];

  if (!balance) {
    return (
      <EmptySection
        description={description}
        emptyHint={t('emptyHint')}
        emptyTitle={t('emptyTitle')}
        icon={Wallet}
        title={title}
      />
    );
  }

  const query = readListParams(ledgerStatementQuerySchema, {
    ...params,
    currency: balance.currency,
  });
  const statement = await getLedgerStatement(organization.id, query);
  const owes = balance.available.amountMinor < 0;

  return (
    <ListScope>
      <div className="flex flex-col gap-6">
        <PageHeader title={title} description={description} />

        <KpiGroup isStacked columns={4}>
          <Kpi
            detail={owes ? t('availableOwed') : t('availableDetail')}
            label={t('available')}
            value={formatMoney(balance.available)}
          />
          <Kpi
            detail={
              balance.nextReleaseAt
                ? t('heldUntil', { date: formatDateIn(balance.nextReleaseAt, { language }) })
                : t('heldNone')
            }
            label={t('held')}
            value={formatMoney(balance.held)}
          />
          <Kpi
            detail={t('doorFeesDetail')}
            label={t('doorFees')}
            value={formatMoney(balance.boxOfficeFeesOwed)}
          />
          <Kpi
            detail={t('collectedDetail')}
            label={t('collected')}
            value={formatMoney(balance.collected)}
          />
        </KpiGroup>

        <Panel
          action={
            <div className="flex flex-wrap items-center gap-2">
              <CurrencyTabs currencies={currencies} currency={balance.currency} />
              <LedgerDownload currency={balance.currency} organizationId={organization.id} />
            </div>
          }
          description={`${t('statementDescription')} ${t('holdNote', { days: summary.holdDays })}`}
          title={t('statement')}
        >
          {statement && (
            <LedgerTable
              page={{
                ...statement,
                items: statement.items.map((entry) => ({
                  ...entry,
                  when: formatDateTimeIn(entry.occurredAt, { language }),
                  amountText: formatMoney(entry.amount),
                  availableFromText: entry.availableAt
                    ? formatDateIn(entry.availableAt, { language })
                    : null,
                })),
              }}
            />
          )}
        </Panel>
      </div>
    </ListScope>
  );
}
