import { MAX_ENTERTAINMENT_TAX_BP } from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { useQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { entertainmentTaxQuery } from '../features/finance/finance-query';
import { recentTaxPeriods } from '../features/finance/tax-periods';
import { TaxScreen } from '../features/finance/tax-screen';
import { useActiveOrganisation } from '../shared/organisations';
import { useCsvShare } from '../shared/pdf';
import { usePull } from '../shared/use-pull';
import { useSettled } from '../shared/use-settled';

/** The Nepali months offered: this one and the three before, as a return is filed monthly. */
const MONTHS = 4;

const RATE_DELAY_MS = 400;

/** A typed rate in basis points, undefined for the platform's own, or null when it doesn't read. */
function rateOf(typed: string): number | undefined | null {
  const trimmed = typed.trim();

  if (trimmed === '') {
    return undefined;
  }

  const bp = Math.round(Number(trimmed) * 100);

  return Number.isFinite(bp) && bp >= 0 && bp <= MAX_ENTERTAINMENT_TAX_BP ? bp : null;
}

/** Nepal's entertainment tax, a Nepali month at a time (decision 1014). */
export default function EntertainmentTaxRoute() {
  const t = useTranslations('finance.tax');
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const [periods] = useState(() => recentTaxPeriods(dateInNepal(new Date()), MONTHS));
  const [periodKey, setPeriodKey] = useState(periods[0]?.key ?? '');
  const [rate, setRate] = useState('');
  const settled = rateOf(useSettled(rate, RATE_DELAY_MS));
  const period = periods.find(({ key }) => key === periodKey);
  const isReadable = organisation !== null && period !== undefined && settled !== null;
  const report = useQuery({
    ...entertainmentTaxQuery(organizationId, {
      from: period?.from ?? '',
      to: period?.to ?? '',
      rateBp: settled ?? undefined,
    }),
    enabled: isReadable,
  });
  // Pulled down, the report is read again, but never at a rate that doesn't read.
  const pull = usePull(() => (isReadable ? report.refetch() : Promise.resolve()));
  const csv = useCsvShare(t('shareFailed'));

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <TaxScreen
        failed={report.isError}
        isRateValid={rateOf(rate) !== null}
        isRefreshing={pull.isRefreshing}
        isSharing={csv.isBusy}
        onPeriod={setPeriodKey}
        onRate={setRate}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void report.refetch();
        }}
        onShare={() => {
          if (!period) {
            return;
          }

          const query = new URLSearchParams({ from: period.from, to: period.to });

          if (settled !== null && settled !== undefined) {
            query.set('rateBp', String(settled));
          }

          void csv.share({
            path: `/v1/organizations/${organizationId}/tax/entertainment/export?${query.toString()}`,
            folder: 'tax',
            fileName: `entertainment-tax-${period.from}-${period.to}.csv`,
          });
        }}
        period={periodKey}
        periods={periods}
        rate={rate}
        report={report.data}
      />
    </>
  );
}
