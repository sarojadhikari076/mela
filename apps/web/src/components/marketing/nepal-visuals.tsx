import { CreditCard, Smartphone } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import { DEFAULT_CURRENCY, type CurrencyCode } from '@mela/contracts';
import { arriveAfter } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';

import { allInRupees, EXAMPLE_EVENT, exampleWhen } from './example-event';
import { money } from './money';
import { Frame, PhoneFrame } from './visual-frame';

/**
 * The figures for what Nepal's buyers see: paying with a wallet, and getting the tickets by SMS.
 * Drawn from the product's parts, in the page's language, with Nepal's date beside the AD one
 * exactly as checkout and the SMS write it (decisions 233 and 439).
 */

const WALLETS = ['Khalti', 'eSewa'] as const;

export type WalletCheckoutVisualProps = { className?: string };

/** Checkout's payment step on a phone, with Khalti chosen. */
export function WalletCheckoutVisual({ className = '' }: WalletCheckoutVisualProps) {
  const t = useTranslations('marketing.visuals');
  const locale = useLocale();
  const total = money(allInRupees(EXAMPLE_EVENT.generalMinor) * 2, 'NPR');

  return (
    <PhoneFrame className={className} label={t('checkoutLabel')}>
      <div className="flex flex-col gap-1 border-b border-separator px-5 pt-6 pb-4">
        <Paragraph className="text-sm leading-tight font-semibold">{EXAMPLE_EVENT.name}</Paragraph>
        <Paragraph size="xs" className="leading-snug text-pretty text-muted">
          {exampleWhen(locale)}
        </Paragraph>
      </div>
      <div className="flex flex-1 flex-col gap-3 px-5 py-4">
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="text-muted">{t('order1')}</span>
          <span className="font-medium tabular-nums">{total}</span>
        </div>
        <Paragraph size="xs" className="pt-1 font-semibold tracking-wide text-muted uppercase">
          {t('payWith')}
        </Paragraph>
        <ul className="flex flex-col gap-2 text-sm">
          {WALLETS.map((wallet, index) => (
            <li
              key={wallet}
              className={`arrive flex items-center gap-3 rounded-lg border px-3 py-2.5 ${index === 0 ? 'border-2 border-accent' : 'border-separator'}`}
              style={arriveAfter(200 + index * 120)}
            >
              <span
                aria-hidden
                className={`grid size-4 place-items-center rounded-full border-2 ${index === 0 ? 'border-accent' : 'border-default'}`}
              >
                {index === 0 && <span className="size-1.5 rounded-full bg-accent" />}
              </span>
              <Smartphone aria-hidden className="size-4 text-muted" />
              <span className="font-medium">{wallet}</span>
            </li>
          ))}
          <li
            className="arrive flex items-center gap-3 rounded-lg border border-separator px-3 py-2.5 text-muted"
            style={arriveAfter(440)}
          >
            <span aria-hidden className="size-4 rounded-full border-2 border-default" />
            <CreditCard aria-hidden className="size-4" />
            <span>{t('cards')}</span>
          </li>
        </ul>
        <div className="mt-auto flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3 border-t border-separator pt-3">
            <span className="text-xs text-muted">{t('total')}</span>
            <span className="text-lg font-semibold tabular-nums">{total}</span>
          </div>
          <span className="rounded-full bg-accent px-4 py-2.5 text-center text-sm font-semibold text-accent-foreground">
            {t('payWithWallet', { total, wallet: WALLETS[0] })}
          </span>
        </div>
      </div>
    </PhoneFrame>
  );
}

export type SmsTicketVisualProps = { className?: string };

/** The tickets as a text message, with the tickets page's share buttons under it. */
export function SmsTicketVisual({ className = '' }: SmsTicketVisualProps) {
  const t = useTranslations('marketing.visuals');
  const locale = useLocale();
  const text = t('smsText', {
    count: 2,
    event: EXAMPLE_EVENT.name,
    when: exampleWhen(locale),
    url: 'melatickets.com/t/8KQ2MD',
  });

  return (
    <PhoneFrame className={className} label={t('smsLabel')}>
      <div className="flex flex-col items-center gap-1 border-b border-separator px-5 pt-6 pb-3">
        <span
          aria-hidden
          className="grid size-10 place-items-center rounded-full bg-accent text-sm font-bold text-accent-foreground"
        >
          M
        </span>
        <span className="text-xs font-semibold tracking-wide">MELA</span>
      </div>
      <div className="flex flex-1 flex-col gap-3 px-4 py-4">
        <Paragraph
          size="sm"
          className="arrive max-w-[92%] rounded-2xl rounded-tl-md bg-surface-secondary px-3.5 py-2.5 leading-snug text-pretty"
          style={arriveAfter(250)}
        >
          {text}
        </Paragraph>
        <div className="mt-auto flex flex-col gap-2">
          {[t('shareWhatsApp'), t('shareViber')].map((label, index) => (
            <span
              key={label}
              className="arrive rounded-full border border-separator px-4 py-2 text-center text-xs font-medium"
              style={arriveAfter(600 + index * 120)}
            >
              {label}
            </span>
          ))}
          <Paragraph size="xs" className="pt-1 text-center text-pretty text-muted">
            {t('findByNumber')}
          </Paragraph>
        </div>
      </div>
    </PhoneFrame>
  );
}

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
