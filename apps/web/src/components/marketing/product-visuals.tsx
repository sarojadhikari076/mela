import { CircleCheckFill, Signal } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import type { CurrencyCode } from '@mela/contracts';
import { quoteTicket, type FeeSchedule } from '@mela/pricing';
import { arriveAfter } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { allIn, allInRupees, EXAMPLE_ABROAD, EXAMPLE_EVENT } from './example-event';
import { money } from './money';
import { Frame, LiveDot } from './visual-frame';

/**
 * Drawn from the product's own parts rather than screenshots, so they're sharp at any size, follow
 * the theme, weigh nothing, and every figure comes from the code that charges it (decision 233).
 */

type Age = { unit: 'now' } | { unit: 'seconds' | 'minutes'; count: number };

/** How each order was paid: by its method's own name, or cash at the box office. */
type PaidWith = 'Khalti' | 'eSewa' | 'card' | 'applePay' | 'cash';

type Order = {
  code: string;
  name: string;
  item: (typeof BUYERS)[number]['item'] | (typeof CARD_ITEMS)[number];
  paid: number;
  with: PaidWith;
  age: Age;
};

const AGES: readonly Age[] = [
  { unit: 'now' },
  { unit: 'seconds', count: 12 },
  { unit: 'seconds', count: 40 },
  { unit: 'minutes', count: 1 },
];

const BUYERS = [
  { code: 'ML-8KQ2MD', name: 'Aarati Gurung', item: 'order1', quantity: 2 },
  { code: 'ML-4HX7RA', name: 'Bikash Thapa', item: 'order2', quantity: 1 },
  { code: 'ML-Z3N9WE', name: 'Sujata Rai', item: 'order3', quantity: 1 },
  { code: 'ML-6TB7QC', name: 'Nischal Shrestha', item: 'order4', quantity: 3 },
] as const;

/** What the Sydney buyers bought: the show sells general admission and front rows. */
const CARD_ITEMS = ['cardOrder', 'frontRows', 'frontRows', 'cardOrder3'] as const;

/** The Kathmandu gig paid by wallet, or the Sydney show paid by card, as production takes. */
function ordersFor(wallets: boolean): Order[] {
  const rupees = [
    EXAMPLE_EVENT.generalMinor,
    EXAMPLE_EVENT.frontMinor,
    EXAMPLE_EVENT.tableMinor,
    EXAMPLE_EVENT.generalMinor,
  ];
  const dollars = [
    EXAMPLE_ABROAD.generalMinor,
    EXAMPLE_ABROAD.frontMinor,
    EXAMPLE_ABROAD.frontMinor,
    EXAMPLE_ABROAD.generalMinor,
  ];
  const methods: readonly PaidWith[] = wallets
    ? ['Khalti', 'eSewa', 'Khalti', 'cash']
    : ['card', 'applePay', 'card', 'cash'];

  return BUYERS.map((buyer, index) => ({
    ...buyer,
    item: wallets ? buyer.item : (CARD_ITEMS[index] ?? 'cardOrder'),
    paid: wallets
      ? allInRupees(rupees[index] ?? 0) * buyer.quantity
      : allIn(dollars[index] ?? 0, EXAMPLE_ABROAD.currency) * buyer.quantity,
    with: methods[index] ?? 'cash',
    age: AGES[index] ?? { unit: 'now' },
  }));
}

/** A method's words: a wallet by its own name, everything else in the page's language. */
const METHOD_KEYS = { card: 'card', applePay: 'applePay', cash: 'cashAtDoor' } as const;

export type LiveOrdersVisualProps = { wallets: boolean; className?: string };

/** New rows arrive one after another, as they do on the dashboard's Orders page. */
export function LiveOrdersVisual({ wallets, className = '' }: LiveOrdersVisualProps) {
  const t = useTranslations('marketing.visuals');
  const currency = wallets ? 'NPR' : EXAMPLE_ABROAD.currency;

  return (
    <Frame aside={<LiveDot />} className={className} title={t('orders')}>
      <ol className="divide-y divide-separator">
        {ordersFor(wallets).map(({ code, name, item, paid, with: paidWith, age }, index) => (
          <li
            key={code}
            className="arrive grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 px-4 py-3"
            style={arriveAfter(300 + index * 180)}
          >
            <span className="truncate text-sm font-medium">{name}</span>
            <span className="text-right text-sm font-semibold tabular-nums">
              {money(paid, currency)}
            </span>
            <span className="truncate text-xs text-muted">
              {t(item)} ·{' '}
              {paidWith === 'Khalti' || paidWith === 'eSewa' ? paidWith : t(METHOD_KEYS[paidWith])}
            </span>
            <span className="text-right text-xs text-muted">
              {age.unit === 'now'
                ? t('justNow')
                : age.unit === 'seconds'
                  ? t('secondsAgo', { count: age.count })
                  : t('minutesAgo', { count: age.count })}
            </span>
          </li>
        ))}
      </ol>
    </Frame>
  );
}

const POOLS = [
  { name: 'hall', sold: 498, held: 26, capacity: 600 },
  { name: 'tables', sold: 17, held: 1, capacity: 20 },
  { name: 'parking', sold: 41, held: 2, capacity: 80 },
] as const;

export type CapacityVisualProps = { className?: string };

/** Shared pools: many tickets draw on one limit, and the bars show sold, held and left. */
export function CapacityVisual({ className = '' }: CapacityVisualProps) {
  const t = useTranslations('marketing.visuals');

  return (
    <Frame
      aside={
        <span className="text-xs text-muted">{t('sharedLimits', { count: POOLS.length })}</span>
      }
      className={className}
      title={t('capacity')}
    >
      <ul className="flex flex-col gap-5 p-4">
        {POOLS.map(({ name, sold, held, capacity }) => {
          const left = capacity - sold - held;

          return (
            <li key={name} className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">{t(name)}</span>
                <span className="text-xs whitespace-nowrap text-muted tabular-nums">
                  {t('leftOf', { left, capacity })}
                </span>
              </div>
              <div
                aria-label={t('poolLabel', { name: t(name), sold, held, left })}
                className="flex h-2 overflow-hidden rounded-full bg-default"
                role="img"
              >
                <span
                  className="grow-right bg-accent"
                  style={{ width: `${String((sold / capacity) * 100)}%` }}
                />
                <span
                  className="grow-right bg-warning"
                  style={{ width: `${String((held / capacity) * 100)}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <Paragraph size="xs" className="flex gap-4 border-t border-separator px-4 py-3 text-muted">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-full bg-accent" /> {t('sold')}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-full bg-warning" /> {t('inBasket')}
        </span>
      </Paragraph>
    </Frame>
  );
}

export type FeeVisualProps = {
  /** Mela's fee in this currency as staff have set it, so the figure can't disagree with checkout. */
  schedule: FeeSchedule;
  currency: CurrencyCode;
  priceMinor: number;
  className?: string;
};

/** What a buyer sees, what the organiser receives, and our fee, for one real price. */
export function FeeVisual({ schedule, currency, priceMinor, className = '' }: FeeVisualProps) {
  const t = useTranslations('marketing.visuals');
  const passOn = quoteTicket(priceMinor, 'PASS_ON', schedule);
  const fee = passOn.buyerPaysMinor - passOn.organiserReceivesMinor;

  return (
    <Frame
      aside={<span className="text-xs text-muted">{t('feePassedOn')}</span>}
      className={className}
      title={t('generalEntry')}
    >
      <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-3 p-4 text-sm">
        <dt className="text-muted">{t('yourPrice')}</dt>
        <dd className="text-right tabular-nums">{money(priceMinor, currency)}</dd>
        <dt className="text-muted">{t('melaFee')}</dt>
        <dd className="text-right tabular-nums">{money(fee, currency)}</dd>
        <dt className="border-t border-separator pt-3 font-semibold">{t('buyersSee')}</dt>
        <dd className="border-t border-separator pt-3 text-right text-lg font-semibold tabular-nums">
          {money(passOn.buyerPaysMinor, currency)}
        </dd>
        <dt className="text-muted">{t('youReceive')}</dt>
        <dd className="text-right font-medium tabular-nums">
          {money(passOn.organiserReceivesMinor, currency)}
        </dd>
      </dl>
    </Frame>
  );
}

export type DoorVisualProps = { className?: string };

/** The scanner's full-screen answer, on a phone with no signal. */
export function DoorVisual({ className = '' }: DoorVisualProps) {
  const t = useTranslations('marketing.visuals');

  return (
    <figure
      aria-label={t('doorLabel')}
      className={`mx-auto flex aspect-[9/17] w-full max-w-[17rem] flex-col overflow-hidden rounded-[2.25rem] border-[6px] border-default bg-success text-success-foreground ${className}`}
    >
      <div className="flex items-center justify-between px-5 pt-4 text-xs font-medium opacity-90">
        <span>{t('mainGate')}</span>
        <span className="flex items-center gap-1 rounded-full bg-black/20 px-2 py-0.5">
          <Signal aria-hidden className="size-3" /> {t('noSignal')}
        </span>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <CircleCheckFill aria-hidden className="size-20" />
        {/* Set solid like a heading, so it takes a Nepali heading's 1.2 too (decision 617). */}
        <Paragraph className="text-3xl leading-none font-black tracking-tight uppercase [&:lang(ne)]:leading-[1.2]">
          {t('letThemIn')}
        </Paragraph>
        <Paragraph size="sm" className="opacity-90">
          {t('doorTicket')}
        </Paragraph>
      </div>
      <figcaption className="bg-black/20 px-5 py-3 text-center text-xs font-medium">
        {t('doorCaption')}
      </figcaption>
    </figure>
  );
}
