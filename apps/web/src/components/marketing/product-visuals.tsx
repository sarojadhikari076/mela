import { CircleCheckFill, Signal } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import { quoteTicket, STANDARD_FEE_SCHEDULE } from '@mela/pricing';
import { arriveAfter } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { gbp } from './gbp';
import { Frame, LiveDot } from './visual-frame';

/**
 * Drawn from the product's own parts rather than screenshots, so they're sharp at any size, follow
 * the theme, weigh nothing, and every figure comes from the code that charges it.
 */

type Age = { unit: 'now' } | { unit: 'seconds' | 'minutes'; count: number };

const ORDERS = [
  { code: 'ME-8KQ2MD', name: 'Priya Shah', item: 'order1', pence: 24430, age: { unit: 'now' } },
  {
    code: 'ME-4HX7RA',
    name: 'Tom Ellis',
    item: 'order2',
    pence: 16485,
    age: { unit: 'seconds', count: 12 },
  },
  {
    code: 'ME-Z3N9WE',
    name: 'Amara Okafor',
    item: 'order3',
    pence: 18260,
    age: { unit: 'seconds', count: 40 },
  },
  {
    code: 'ME-6TB1QC',
    name: 'Liam Walsh',
    item: 'order4',
    pence: 22590,
    age: { unit: 'minutes', count: 1 },
  },
] as const satisfies readonly {
  code: string;
  name: string;
  item: 'order1' | 'order2' | 'order3' | 'order4';
  pence: number;
  age: Age;
}[];

export type LiveOrdersVisualProps = { className?: string };

/** New rows arrive one after another, as they do on the dashboard's Orders page. */
export function LiveOrdersVisual({ className = '' }: LiveOrdersVisualProps) {
  const t = useTranslations('marketing.visuals');

  return (
    <Frame aside={<LiveDot />} className={className} title={t('orders')}>
      <ol className="divide-y divide-separator">
        {ORDERS.map(({ code, name, item, pence, age }, index) => (
          <li
            key={code}
            className="arrive grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 px-4 py-3"
            style={arriveAfter(300 + index * 180)}
          >
            <span className="truncate text-sm font-medium">{name}</span>
            <span className="text-right text-sm font-semibold tabular-nums">{gbp(pence)}</span>
            <span className="truncate text-xs text-muted">
              <span className="font-mono">{code}</span> · {t(item)}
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
  { name: 'siteCapacity', sold: 3_912, held: 46, capacity: 5_000 },
  { name: 'camping', sold: 1_488, held: 12, capacity: 1_500 },
  { name: 'parking', sold: 402, held: 3, capacity: 900 },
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
                <span className="text-xs text-muted tabular-nums">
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
  priceMinor?: number;
  className?: string;
};

/** What a buyer sees, what the organiser receives, and our fee, for one real price. */
export function FeeVisual({ priceMinor = 2_000, className = '' }: FeeVisualProps) {
  const t = useTranslations('marketing.visuals');
  const common = useTranslations('marketing.common');
  const passOn = quoteTicket(priceMinor, 'PASS_ON', STANDARD_FEE_SCHEDULE);
  const fee = passOn.buyerPaysMinor - passOn.organiserReceivesMinor;

  return (
    <Frame
      aside={<span className="text-xs text-muted">{t('feePassedOn')}</span>}
      className={className}
      title={common('weekendPass')}
    >
      <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-3 p-4 text-sm">
        <dt className="text-muted">{t('yourPrice')}</dt>
        <dd className="text-right tabular-nums">{gbp(priceMinor)}</dd>
        <dt className="text-muted">{t('melaFee')}</dt>
        <dd className="text-right tabular-nums">{gbp(fee)}</dd>
        <dt className="border-t border-separator pt-3 font-semibold">{t('buyersSee')}</dt>
        <dd className="border-t border-separator pt-3 text-right text-lg font-semibold tabular-nums">
          {gbp(passOn.buyerPaysMinor)}
        </dd>
        <dt className="text-muted">{t('youReceive')}</dt>
        <dd className="text-right font-medium tabular-nums">
          {gbp(passOn.organiserReceivesMinor)}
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
        <Paragraph className="text-3xl leading-none font-black tracking-tight uppercase">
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
