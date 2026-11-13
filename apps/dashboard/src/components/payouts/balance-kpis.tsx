import type { LedgerBalance } from '@mela/contracts';
import { formatDateIn, formatMoney } from '@mela/i18n';
import { getLocale, getTimeZone, getTranslations } from 'next-intl/server';

import { Kpi, KpiGroup } from '../../shared/charts/kpi';

export type BalanceKpisProps = { balance: LedgerBalance };

/** One currency's balance: what can be paid out, what is held, and what door sales owe Mela. */
export async function BalanceKpis({ balance }: BalanceKpisProps) {
  const [t, language] = await Promise.all([getTranslations('payouts'), getLocale()]);
  const timeZone = await getTimeZone();
  const owes = balance.available.amountMinor < 0;

  return (
    <KpiGroup isStacked columns={4}>
      <Kpi
        detail={owes ? t('availableOwed') : t('availableDetail')}
        label={t('available')}
        value={formatMoney(balance.available)}
      />
      <Kpi
        detail={
          balance.nextReleaseAt
            ? t('heldUntil', { date: formatDateIn(balance.nextReleaseAt, { language, timeZone }) })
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
  );
}
