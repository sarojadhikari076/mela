import { CircleCheckFill, Signal } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import { quoteTicket, STANDARD_FEE_SCHEDULE } from '@ticketpulse/pricing';
import { arriveAfter } from '@ticketpulse/ui';
import type { ReactNode } from 'react';

import { gbp } from './gbp';

export type FrameProps = {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
};

/**
 * Drawn from the product's own parts rather than screenshots, so they're sharp at any size, follow
 * the theme, weigh nothing, and every figure comes from the code that charges it.
 */

function Frame({ title, aside, children, className = '' }: FrameProps) {
  return (
    <figure
      className={`overflow-hidden rounded-xl border border-separator bg-surface text-surface-foreground ${className}`}
    >
      <figcaption className="flex items-center justify-between gap-3 border-b border-separator px-4 py-3 text-sm font-semibold">
        {title}
        {aside}
      </figcaption>
      {children}
    </figure>
  );
}

function LiveDot() {
  return (
    <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
      <span aria-hidden className="relative flex size-2">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60 motion-reduce:hidden" />
        <span className="relative inline-flex size-2 rounded-full bg-success" />
      </span>
      Live
    </span>
  );
}

const ORDERS = [
  {
    code: 'TP-8KQ2MD',
    name: 'Priya Shah',
    items: '2 × Weekend Pass',
    pence: 24430,
    when: 'Just now',
  },
  {
    code: 'TP-4HX7RA',
    name: 'Tom Ellis',
    items: 'Weekend + Camping',
    pence: 16485,
    when: '12s ago',
  },
  { code: 'TP-Z3N9WE', name: 'Amara Okafor', items: '4 × Day Pass', pence: 18260, when: '40s ago' },
  { code: 'TP-6TB1QC', name: 'Liam Walsh', items: 'VIP Weekend', pence: 22590, when: '1m ago' },
];

export type LiveOrdersVisualProps = { className?: string };

/** New rows arrive one after another, as they do on the dashboard's Orders page. */
export function LiveOrdersVisual({ className = '' }: LiveOrdersVisualProps) {
  return (
    <Frame aside={<LiveDot />} className={className} title="Orders">
      <ol className="divide-y divide-separator">
        {ORDERS.map(({ code, name, items, pence, when }, index) => (
          <li
            key={code}
            className="arrive grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 px-4 py-3"
            style={arriveAfter(300 + index * 180)}
          >
            <span className="truncate text-sm font-medium">{name}</span>
            <span className="text-right text-sm font-semibold tabular-nums">{gbp(pence)}</span>
            <span className="truncate text-xs text-muted">
              <span className="font-mono">{code}</span> · {items}
            </span>
            <span className="text-right text-xs text-muted">{when}</span>
          </li>
        ))}
      </ol>
    </Frame>
  );
}

const POOLS = [
  { name: 'Site capacity', sold: 3_912, held: 46, capacity: 5_000 },
  { name: 'Camping', sold: 1_488, held: 12, capacity: 1_500 },
  { name: 'Parking', sold: 402, held: 3, capacity: 900 },
];

export type CapacityVisualProps = { className?: string };

/** Shared pools: many tickets draw on one limit, and the bars show sold, held and left. */
export function CapacityVisual({ className = '' }: CapacityVisualProps) {
  return (
    <Frame
      aside={<span className="text-xs text-muted">3 shared limits</span>}
      className={className}
      title="Capacity"
    >
      <ul className="flex flex-col gap-5 p-4">
        {POOLS.map(({ name, sold, held, capacity }) => {
          const left = capacity - sold - held;

          return (
            <li key={name} className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">{name}</span>
                <span className="text-xs text-muted tabular-nums">
                  {left.toLocaleString('en-GB')} left of {capacity.toLocaleString('en-GB')}
                </span>
              </div>
              <div
                aria-label={`${name}: ${String(sold)} sold, ${String(held)} on hold, ${String(left)} left`}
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
          <span aria-hidden className="size-2 rounded-full bg-accent" /> Sold
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-full bg-warning" /> In someone&apos;s basket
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
  const passOn = quoteTicket(priceMinor, 'PASS_ON', STANDARD_FEE_SCHEDULE);
  const fee = passOn.buyerPaysMinor - passOn.organiserReceivesMinor;

  return (
    <Frame
      aside={<span className="text-xs text-muted">Fee passed on</span>}
      className={className}
      title="Weekend Pass"
    >
      <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-3 p-4 text-sm">
        <dt className="text-muted">Your price</dt>
        <dd className="text-right tabular-nums">{gbp(priceMinor)}</dd>
        <dt className="text-muted">TicketPulse fee</dt>
        <dd className="text-right tabular-nums">{gbp(fee)}</dd>
        <dt className="border-t border-separator pt-3 font-semibold">
          Buyers see, from the first screen
        </dt>
        <dd className="border-t border-separator pt-3 text-right text-lg font-semibold tabular-nums">
          {gbp(passOn.buyerPaysMinor)}
        </dd>
        <dt className="text-muted">You receive</dt>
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
  return (
    <figure
      aria-label="The door app admitting a ticket with no signal"
      className={`mx-auto flex aspect-[9/17] w-full max-w-[17rem] flex-col overflow-hidden rounded-[2.25rem] border-[6px] border-default bg-success text-success-foreground ${className}`}
    >
      <div className="flex items-center justify-between px-5 pt-4 text-xs font-medium opacity-90">
        <span>Main gate</span>
        <span className="flex items-center gap-1 rounded-full bg-black/20 px-2 py-0.5">
          <Signal aria-hidden className="size-3" /> No signal
        </span>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <CircleCheckFill aria-hidden className="size-20" />
        <Paragraph className="text-3xl leading-none font-black tracking-tight uppercase">
          Let them in
        </Paragraph>
        <Paragraph size="sm" className="opacity-90">
          Weekend Pass · Amara Okafor
        </Paragraph>
      </div>
      <figcaption className="bg-black/20 px-5 py-3 text-center text-xs font-medium">
        Checked on this phone · syncs when signal returns
      </figcaption>
    </figure>
  );
}

/** Hourly sales, as the dashboard's chart draws them. Made-up figures, shaped like an on-sale. */
const HOURS = [4, 6, 5, 9, 31, 88, 64, 42, 30, 26, 35, 22];

export type SalesPulseVisualProps = { className?: string };

/** The event overview's figures, which move by themselves while tickets sell. */
export function SalesPulseVisual({ className = '' }: SalesPulseVisualProps) {
  const peak = Math.max(...HOURS);

  return (
    <Frame aside={<LiveDot />} className={className} title="Riverside Festival 2027">
      <dl className="grid grid-cols-3 divide-x divide-separator border-b border-separator">
        {[
          { label: 'Revenue today', value: gbp(3_820_430) },
          { label: 'Sold today', value: '312' },
          { label: 'In baskets', value: '46' },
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
          <span>8am</span>
          <span>On-sale, 1pm</span>
          <span>7pm</span>
        </Paragraph>
      </div>
    </Frame>
  );
}

const PLAN = [
  { label: 'Today', pence: 3_300 },
  { label: '1 Feb', pence: 2_475 },
  { label: '1 Mar', pence: 2_475 },
  { label: '1 Apr', pence: 2_475 },
  { label: '1 May', pence: 2_475 },
];

export type PaymentPlanVisualProps = { className?: string };

/** How the payment plan choice is meant to look at checkout (doc 04): a real choice, every date. */
export function PaymentPlanVisual({ className = '' }: PaymentPlanVisualProps) {
  const total = PLAN.reduce((sum, { pence }) => sum + pence, 0);

  return (
    <Frame
      aside={
        <span className="rounded-full border border-separator px-2 py-0.5 text-xs text-muted">
          Coming soon
        </span>
      }
      className={className}
      title="Choose how to pay"
    >
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between rounded-lg border border-separator px-4 py-3 text-sm">
          <span>Pay in full</span>
          <span className="font-semibold tabular-nums">{gbp(total)}</span>
        </div>
        <div className="flex flex-col gap-3 rounded-lg border-2 border-accent px-4 py-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-medium">Pay monthly</span>
            <span className="font-semibold tabular-nums">{gbp(PLAN[0]?.pence ?? 0)} today</span>
          </div>
          <ol className="grid grid-cols-5 gap-1.5">
            {PLAN.map(({ label, pence }) => (
              <li
                key={label}
                className="flex flex-col gap-1 rounded-md bg-default px-1.5 py-2 text-center"
              >
                <span className="text-[0.65rem] text-muted">{label}</span>
                <span className="text-xs font-medium tabular-nums">{gbp(pence)}</span>
              </li>
            ))}
          </ol>
          <Paragraph size="xs" className="text-muted">
            Total {gbp(total)}, the same as paying in full
          </Paragraph>
        </div>
      </div>
    </Frame>
  );
}
