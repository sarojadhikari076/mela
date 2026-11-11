import { Paragraph } from '@heroui/react';
import { arriveAfter } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { gbp } from './gbp';
import { Frame, LiveDot } from './visual-frame';

/**
 * Drawn from the product's own parts rather than screenshots, as the visuals beside them are, so
 * they stay sharp at any size and follow the theme.
 */

/** Hourly sales, as the dashboard's chart draws them. Made-up figures, shaped like an on-sale. */
const HOURS = [4, 6, 5, 9, 31, 88, 64, 42, 30, 26, 35, 22];

export type SalesPulseVisualProps = { className?: string };

/** The event overview's figures, which move by themselves while tickets sell. */
export function SalesPulseVisual({ className = '' }: SalesPulseVisualProps) {
  const t = useTranslations('marketing.visuals');
  const peak = Math.max(...HOURS);

  return (
    <Frame aside={<LiveDot />} className={className} title="Riverside Festival 2027">
      <dl className="grid grid-cols-3 divide-x divide-separator border-b border-separator">
        {[
          { label: t('revenueToday'), value: gbp(3_820_430) },
          { label: t('soldToday'), value: '312' },
          { label: t('inBaskets'), value: '46' },
        ].map(({ label, value }) => (
          <div key={label} className="flex flex-col gap-1 px-4 py-3">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-lg font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-2 p-4">
        <div aria-hidden className="flex h-28 items-end gap-1.5">
          {HOURS.map((count, index) => (
            <span
              // Bars are fixed, so their position is their identity.
              key={index}
              className={`grow-up flex-1 rounded-t-sm ${index === 5 ? 'bg-accent' : 'bg-default'}`}
              style={{ height: `${String((count / peak) * 100)}%`, ...arriveAfter(index * 45) }}
            />
          ))}
        </div>
        <Paragraph size="xs" className="flex justify-between text-muted">
          <span>{t('morning')}</span>
          <span>{t('onSale')}</span>
          <span>{t('evening')}</span>
        </Paragraph>
      </div>
    </Frame>
  );
}

const PLAN = [
  { label: 'dateToday', pence: 3_300 },
  { label: 'date1Feb', pence: 2_475 },
  { label: 'date1Mar', pence: 2_475 },
  { label: 'date1Apr', pence: 2_475 },
  { label: 'date1May', pence: 2_475 },
] as const;

export type PaymentPlanVisualProps = { className?: string };

/** How the payment plan choice is meant to look at checkout (doc 04): a real choice, every date. */
export function PaymentPlanVisual({ className = '' }: PaymentPlanVisualProps) {
  const t = useTranslations('marketing.visuals');
  const common = useTranslations('marketing.common');
  const total = PLAN.reduce((sum, { pence }) => sum + pence, 0);

  return (
    <Frame
      aside={
        <span className="rounded-full border border-separator px-2 py-0.5 text-xs text-muted">
          {common('comingSoon')}
        </span>
      }
      className={className}
      title={t('choosePay')}
    >
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between rounded-lg border border-separator px-4 py-3 text-sm">
          <span>{t('payInFull')}</span>
          <span className="font-semibold tabular-nums">{gbp(total)}</span>
        </div>
        <div className="flex flex-col gap-3 rounded-lg border-2 border-accent px-4 py-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-medium">{t('payMonthly')}</span>
            <span className="font-semibold tabular-nums">
              {t('today', { price: gbp(PLAN[0].pence) })}
            </span>
          </div>
          <ol className="grid grid-cols-5 gap-1.5">
            {PLAN.map(({ label, pence }) => (
              <li
                key={label}
                className="flex flex-col gap-1 rounded-md bg-default px-1.5 py-2 text-center"
              >
                <span className="text-[0.65rem] text-muted">{t(label)}</span>
                <span className="text-xs font-medium tabular-nums">{gbp(pence)}</span>
              </li>
            ))}
          </ol>
          <Paragraph size="xs" className="text-muted">
            {t('planTotal', { total: gbp(total) })}
          </Paragraph>
        </div>
      </div>
    </Frame>
  );
}
