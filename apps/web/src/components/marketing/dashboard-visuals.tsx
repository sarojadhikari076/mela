import { Paragraph } from '@heroui/react';
import { arriveAfter } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { EXAMPLE_EVENT } from './example-event';
import { money } from './money';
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
    <Frame aside={<LiveDot />} className={className} title={EXAMPLE_EVENT.name}>
      <dl className="grid grid-cols-3 divide-x divide-separator border-b border-separator">
        {[
          { label: t('revenueToday'), value: money(38_245_000, 'NPR') },
          { label: t('soldToday'), value: '248' },
          { label: t('inBaskets'), value: '17' },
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
