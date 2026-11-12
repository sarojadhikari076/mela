import { Wallet } from '@gravity-ui/icons';
import type { BoxOfficeReport } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { EmptyState } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { Panel } from '../../shared/panel';

export type TakingsPanelProps = { report: BoxOfficeReport };

/**
 * What each seller took, by how it was paid: what they should hand over at the end of the night,
 * and Mela's fee on it, which the organiser owes until a payout settles it (decision 456).
 */
export function TakingsPanel({ report }: TakingsPanelProps) {
  const t = useTranslations('boxOffice.takings');

  return (
    <Panel description={t('description')} title={t('title')}>
      {report.sellers.length === 0 ? (
        <EmptyState icon={Wallet} size="sm" title={t('emptyTitle')}>
          {t('emptyHint')}
        </EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="py-2 pr-3 font-medium">{t('seller')}</th>
                <th className="px-3 py-2 text-right font-medium">{t('tickets')}</th>
                <th className="px-3 py-2 text-right font-medium">{t('cash')}</th>
                <th className="px-3 py-2 text-right font-medium">{t('qr')}</th>
                <th className="px-3 py-2 text-right font-medium">{t('card')}</th>
                <th className="py-2 pl-3 text-right font-medium">{t('total')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-separator tabular-nums">
              {report.sellers.map((seller) => (
                <tr key={seller.userId}>
                  <td className="py-2 pr-3">{seller.name || t('formerMember')}</td>
                  <td className="px-3 py-2 text-right">{seller.tickets}</td>
                  <td className="px-3 py-2 text-right">{formatMoney(seller.cash)}</td>
                  <td className="px-3 py-2 text-right">{formatMoney(seller.qr)}</td>
                  <td className="px-3 py-2 text-right">{formatMoney(seller.card)}</td>
                  <td className="py-2 pl-3 text-right font-medium">{formatMoney(seller.total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-separator tabular-nums">
              <tr>
                <td className="py-2 pr-3 font-medium" colSpan={5}>
                  {t('totalRow')}
                </td>
                <td className="py-2 pl-3 text-right font-semibold">{formatMoney(report.total)}</td>
              </tr>
              <tr>
                <td className="py-1 pr-3 text-muted" colSpan={5}>
                  {t('feeOwed')}
                </td>
                <td className="py-1 pl-3 text-right text-muted">{formatMoney(report.feeOwed)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </Panel>
  );
}
