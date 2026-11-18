import { DEFAULT_CURRENCY, type CurrencyCode } from '@mela/contracts';
import { arriveAfter } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';

import { money } from './money';
import { Frame } from './visual-frame';

const STOPS = [
  { city: 'kathmandu', date: '2027-03-20', currency: 'NPR', priceMinor: 199_900 },
  { city: 'sydney', date: '2027-04-10', currency: 'AUD', priceMinor: 6_500 },
  { city: 'auckland', date: '2027-04-17', currency: 'NZD', priceMinor: 6_000 },
  { city: 'london', date: '2027-05-01', currency: DEFAULT_CURRENCY, priceMinor: 3_500 },
  { city: 'berlin', date: '2027-05-08', currency: 'EUR', priceMinor: 4_000 },
  { city: 'toronto', date: '2027-05-22', currency: 'CAD', priceMinor: 5_500 },
  { city: 'newYork', date: '2027-05-29', currency: 'USD', priceMinor: 4_500 },
] as const satisfies readonly {
  city: string;
  date: string;
  currency: CurrencyCode;
  priceMinor: number;
}[];

export type TourVisualProps = { className?: string };

/** One tour, each date selling in its own city's currency. Invented dates and prices. */
export function TourVisual({ className = '' }: TourVisualProps) {
  const t = useTranslations('marketing.visuals');
  const locale = useLocale();
  const day = new Intl.DateTimeFormat(locale === 'ne' ? 'ne-NP' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

  return (
    <Frame className={className} title={t('tour')}>
      <ol aria-label={t('tourLabel')} className="divide-y divide-separator">
        {STOPS.map(({ city, date, currency, priceMinor }, index) => (
          <li
            key={city}
            className="arrive grid grid-cols-[4.5rem_1fr_auto] items-baseline gap-3 px-4 py-2.5 text-sm"
            style={arriveAfter(index * 90)}
          >
            <span className="text-xs text-muted tabular-nums">{day.format(new Date(date))}</span>
            <span className="font-medium">{t(`cities.${city}`)}</span>
            <span className="flex items-baseline gap-2 tabular-nums">
              <span className="rounded border border-separator px-1.5 font-mono text-[0.65rem] text-muted">
                {currency}
              </span>
              <span className="font-semibold">{money(priceMinor, currency)}</span>
            </span>
          </li>
        ))}
      </ol>
    </Frame>
  );
}
