import { Check } from '@gravity-ui/icons';
import { Heading, Paragraph } from '@heroui/react';
import { quoteTicket, type FeeSchedule } from '@mela/pricing';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { Link } from '../../i18n/navigation';
import type { Claims } from '../../lib/claims';
import { isWalletMarket, MARKETS, type Market, type MarketId } from '../../lib/markets';
import type { CurrencyPricing, PublicPricing } from '../../lib/public-pricing';

import { FeeCalculator } from './fee-calculator';
import { MarketTabs } from './market-tabs';
import { feeText, money } from './money';

/** What our fee comes to on one ticket, from the code that charges it. */
const feeOn = (priceMinor: number, schedule: FeeSchedule) => {
  const { buyerPaysMinor, organiserReceivesMinor } = quoteTicket(priceMinor, 'PASS_ON', schedule);

  return buyerPaysMinor - organiserReceivesMinor;
};

type Plan = {
  id: 'free' | 'paid' | 'sms' | 'instalments';
  name: string;
  price: string;
  unit: string;
  points: readonly string[];
  note: string | null;
  /** Built but not live: muted, with a Coming soon chip above its name (decision 780). */
  soon: boolean;
};

type Translate = Awaited<ReturnType<typeof getTranslations<'marketing.pricing'>>>;

/** What a market costs, card by card, each figure from the code that charges it. */
function plansFor(
  market: Market,
  { schedule, sms }: CurrencyPricing,
  t: Translate,
  claims: Claims,
) {
  const { id, currency, examplePriceMinor } = market;
  const wallet = isWalletMarket(id);
  // Rupee tickets sell only once a wallet takes real rupees.
  const paidSoon = wallet && !claims.wallets;
  const format = (amountMinor: number) => money(amountMinor, currency);
  const cap = format(schedule.capMinor);
  const from = format(
    Math.ceil(((schedule.capMinor - schedule.fixedMinor) * 10_000) / schedule.percentBp),
  );
  const exampleFor = (priceMinor: number) =>
    t('paid.point1', { fee: format(feeOn(priceMinor, schedule)), price: format(priceMinor) });
  const plans: Plan[] = [
    {
      id: 'free',
      name: t('free.name'),
      price: t('free.price'),
      unit: t('free.unit'),
      points: [t('free.point1'), t('free.point2'), t('free.point3')],
      note: null,
      soon: false,
    },
    {
      id: 'paid',
      name: wallet ? t('paid.nameRupees') : t('paid.name'),
      price: feeText(schedule, currency),
      unit: t('paid.unit', { cap }),
      points: [
        exampleFor(examplePriceMinor),
        exampleFor(examplePriceMinor * 2),
        t('paid.point3', { cap, from }),
      ],
      note: paidSoon ? t('paid.noteSoon') : wallet ? t('paid.noteWallet') : t('paid.noteStripe'),
      soon: paidSoon,
    },
  ];

  if (sms) {
    plans.push({
      id: 'sms',
      name: t('sms.name'),
      price: format(sms.home),
      unit: t('sms.unit'),
      points: [
        t('sms.point1', { home: format(sms.home) }),
        t('sms.point2', { abroad: format(sms.abroad) }),
        t('sms.point3'),
      ],
      note: null,
      soon: claims.smsCountries.length === 0,
    });
  }

  // Payment plans will run on Stripe, so they are offered where Stripe is (decision 582).
  if (!wallet) {
    plans.push({
      id: 'instalments',
      name: t('instalments.name'),
      price: '+1%',
      unit: t('instalments.unit'),
      points: [t('instalments.point1'), t('instalments.point2'), t('instalments.point3')],
      note: null,
      soon: true,
    });
  }

  return plans;
}

type PlanCardProps = Plan & { soonLabel: string };

/** One plan: the paid one in the accent's border, one not yet live muted and marked as such. */
function PlanCard({ id, name, price, unit, points, note, soon, soonLabel }: PlanCardProps) {
  return (
    <li
      className={`flex flex-col gap-6 rounded-xl border p-6 sm:p-8 ${id === 'paid' && !soon ? 'border-accent' : 'border-separator'}`}
    >
      <header className="flex flex-col items-start gap-2">
        {soon && (
          <span className="chip rounded-full border border-separator px-2 py-0.5 text-xs whitespace-nowrap text-muted">
            {soonLabel}
          </span>
        )}
        <Heading level={3} className="text-base font-semibold text-nowrap">
          {name}
        </Heading>
      </header>
      <Paragraph className={`flex flex-col gap-1 ${soon ? 'text-muted' : ''}`}>
        <span className="text-4xl font-semibold tracking-tight whitespace-nowrap tabular-nums">
          {price}
        </span>
        <span className="text-sm text-pretty text-muted tabular-nums">{unit}</span>
      </Paragraph>
      <ul className="flex flex-col gap-3 border-t border-separator pt-6 text-sm">
        {points.map((point) => (
          <li key={point} className="flex gap-3 text-pretty tabular-nums">
            <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
            {point}
          </li>
        ))}
      </ul>
      {note !== null && (
        <Paragraph size="sm" className="mt-auto text-pretty text-muted">
          {note}
        </Paragraph>
      )}
    </li>
  );
}

type MarketPanelProps = { market: Market; pricing: CurrencyPricing; claims: Claims };

/** One market's plans, then the calculator on its fee, in its currency. */
async function MarketPanel({ market, pricing, claims }: MarketPanelProps) {
  const [t, common] = await Promise.all([
    getTranslations('marketing.pricing'),
    getTranslations('marketing.common'),
  ]);
  const { id, currency, examplePriceMinor } = market;
  const plans = plansFor(market, pricing, t, claims);

  return (
    <div className="flex flex-col gap-10">
      <ul
        aria-label={t('costsLabel', { market: t(`markets.${id}`) })}
        className={`grid gap-4 md:grid-cols-2 ${plans.length > 3 ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}
      >
        {plans.map((plan) => (
          <PlanCard key={plan.id} {...plan} soonLabel={common('comingSoon')} />
        ))}
      </ul>
      {isWalletMarket(id) && (
        <Paragraph className="flex flex-wrap items-center gap-x-2 text-pretty text-muted">
          {t('palaces')}
          <Link className="font-medium whitespace-nowrap text-foreground text-link" href="/palaces">
            {t('palacesLink')} →
          </Link>
        </Paragraph>
      )}
      <section aria-labelledby={`calculator-${id}`} className="flex flex-col gap-6">
        <header className="flex max-w-2xl flex-col gap-2">
          <Heading level={3} className="text-2xl font-semibold" id={`calculator-${id}`}>
            {t('calculator.title')}
          </Heading>
          <Paragraph className="text-pretty text-muted">{t('calculator.lead')}</Paragraph>
        </header>
        <FeeCalculator
          currency={currency}
          examplePriceMinor={examplePriceMinor}
          schedule={pricing.schedule}
          wallet={isWalletMarket(id)}
        />
      </section>
    </div>
  );
}

export type MarketPricingProps = { pricing: PublicPricing; claims: Claims };

/**
 * Every market's fee, one at a time (decision 582). The panels are drawn here on the server and
 * handed to the tabs; the calculator inside them is the one client part, and this provider gives
 * it its own words and nothing else, since the layout keeps `marketing` off the client
 * (`client-messages.ts`) and a provider's messages replace its parent's.
 */
export async function MarketPricing({ pricing, claims }: MarketPricingProps) {
  const [{ marketing }, t] = await Promise.all([
    getMessages(),
    getTranslations('marketing.pricing'),
  ]);
  const panels = Object.fromEntries(
    MARKETS.map((market) => [
      market.id,
      <MarketPanel
        key={market.id}
        claims={claims}
        market={market}
        pricing={pricing[market.currency]}
      />,
    ]),
  ) as Record<MarketId, ReactNode>;

  return (
    <NextIntlClientProvider messages={{ marketing: { calculator: marketing.calculator } }}>
      <MarketTabs
        label={t('marketsLabel')}
        markets={MARKETS.map(({ id }) => ({ id, label: t(`markets.${id}`) }))}
        panels={panels}
      />
    </NextIntlClientProvider>
  );
}
