import { Paragraph } from '@heroui/react';
import { nepaliFiscalYear } from '@mela/i18n';
import { useTranslations } from 'next-intl';

import { allInRupees, EXAMPLE_EVENT } from './example-event';
import { money } from './money';
import { Frame } from './visual-frame';

/**
 * The organiser's side of the money in Nepal: the Payouts page's balance and statement
 * (decisions 462 to 466), and a buyer's tax invoice (decision 468). Invented figures.
 */

const STATEMENT = [
  { kind: 'sale', amount: 19_206_000, event: 'Dhun Nights: Pokhara' },
  { kind: 'refund', amount: -allInRupees(EXAMPLE_EVENT.frontMinor), code: 'ML-4HX7RA' },
  { kind: 'doorFees', amount: -240_000 },
  { kind: 'payout', amount: -15_000_000, last: '4521', paid: true },
] as const;

export type PayoutStatementVisualProps = { className?: string };

export function PayoutStatementVisual({ className = '' }: PayoutStatementVisualProps) {
  const t = useTranslations('marketing.visuals');

  return (
    <Frame className={className} title={t('payouts')}>
      <dl className="grid grid-cols-2 divide-x divide-separator border-b border-separator">
        <div className="flex flex-col gap-1 px-4 py-3">
          <dt className="text-xs text-muted">{t('available')}</dt>
          <dd className="text-lg font-semibold tabular-nums">{money(3_650_850, 'NPR')}</dd>
        </div>
        <div className="flex flex-col gap-1 px-4 py-3">
          <dt className="text-xs text-muted">{t('held')}</dt>
          <dd className="text-lg font-semibold tabular-nums">{money(38_245_000, 'NPR')}</dd>
        </div>
      </dl>
      <Paragraph size="xs" className="px-4 pt-3 font-semibold tracking-wide text-muted uppercase">
        {t('statement')}
      </Paragraph>
      <ul className="flex flex-col divide-y divide-separator px-4 pb-1">
        {STATEMENT.map((line) => (
          <li key={line.kind} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate">
                {line.kind === 'sale'
                  ? t('saleProceeds', { event: line.event })
                  : line.kind === 'refund'
                    ? t('refund', { code: line.code })
                    : line.kind === 'doorFees'
                      ? t('doorFees')
                      : t('payoutTo', { last: line.last })}
              </span>
              {line.kind === 'payout' && (
                <span className="chip rounded-full bg-success/15 px-2 py-0.5 text-[0.65rem] font-semibold text-success">
                  {t('paid')}
                </span>
              )}
            </span>
            <span
              className={`shrink-0 tabular-nums ${line.amount > 0 ? 'font-semibold' : 'text-muted'}`}
            >
              {line.amount > 0 ? '+' : '−'}
              {money(Math.abs(line.amount), 'NPR')}
            </span>
          </li>
        ))}
      </ul>
    </Frame>
  );
}

/** VAT at Nepal's 13%, inside the ticket price, as the invoice splits it. */
const VAT_BP = 1_300;

export type TaxInvoiceVisualProps = { className?: string };

export function TaxInvoiceVisual({ className = '' }: TaxInvoiceVisualProps) {
  const t = useTranslations('marketing.visuals');
  const total = EXAMPLE_EVENT.generalMinor * 2;
  const taxable = Math.round((total * 10_000) / (10_000 + VAT_BP));
  const number = `${nepaliFiscalYear(EXAMPLE_EVENT.startsAt)}-000128`;

  return (
    <Frame
      aside={<span className="font-mono text-xs text-muted">{t('invoiceNo', { number })}</span>}
      className={className}
      title={t('taxInvoice')}
    >
      <div className="flex flex-col gap-1 border-b border-separator px-4 py-3 text-sm">
        <span className="font-semibold">{EXAMPLE_EVENT.organiser}</span>
        <span className="text-xs text-muted">{t('pan', { pan: '609876543' })}</span>
        <span className="pt-1 text-xs text-muted">
          {t('buyer')} · Aarati Gurung · {t('pan', { pan: '301234567' })}
        </span>
      </div>
      <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 p-4 text-sm">
        <dt className="text-muted">{t('order1')}</dt>
        <dd className="text-right tabular-nums">{money(total, 'NPR')}</dd>
        <dt className="text-muted">{t('taxable')}</dt>
        <dd className="text-right tabular-nums">{money(taxable, 'NPR')}</dd>
        <dt className="text-muted">{t('vat', { rate: '13%' })}</dt>
        <dd className="text-right tabular-nums">{money(total - taxable, 'NPR')}</dd>
        <dt className="border-t border-separator pt-2 font-semibold">{t('invoiceTotal')}</dt>
        <dd className="border-t border-separator pt-2 text-right font-semibold tabular-nums">
          {money(total, 'NPR')}
        </dd>
      </dl>
    </Frame>
  );
}
