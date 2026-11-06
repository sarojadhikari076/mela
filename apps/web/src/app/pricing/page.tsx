import { Check } from '@gravity-ui/icons';
import { Heading, Paragraph } from '@heroui/react';
import { quoteTicket, STANDARD_FEE_SCHEDULE } from '@ticketpulse/pricing';
import type { Metadata } from 'next';

import { FeeCalculator } from '../../components/marketing/fee-calculator';
import { gbp } from '../../components/marketing/gbp';
import {
  ClosingCall,
  Container,
  Eyebrow,
  Faq,
  FaqStructuredData,
  SectionHeading,
  StartLink,
} from '../../components/marketing/layout';

const { percentBp, fixedMinor, capMinor } = STANDARD_FEE_SCHEDULE;
const FEE = `${String(percentBp / 100)}% + ${String(fixedMinor)}p`;
const CAP = gbp(capMinor);
/** Every example on the page comes from the code that charges it. */
const feeOn = (priceMinor: number) => {
  const { buyerPaysMinor, organiserReceivesMinor } = quoteTicket(
    priceMinor,
    'PASS_ON',
    STANDARD_FEE_SCHEDULE,
  );

  return buyerPaysMinor - organiserReceivesMinor;
};

export const metadata: Metadata = {
  title: 'Pricing | TicketPulse',
  description: `${FEE} per paid ticket, capped at ${CAP}. Free events are free. No monthly fee, no contract and no feature gates.`,
  alternates: { canonical: '/pricing' },
  openGraph: { url: '/pricing' },
};

const PLANS = [
  {
    name: 'Free events',
    price: '£0',
    unit: 'for every free ticket',
    points: ['Every feature', 'Unlimited free tickets', 'Door app included'],
    note: null,
  },
  {
    name: 'Paid tickets',
    price: FEE,
    unit: `per paid ticket, capped at ${CAP}`,
    points: [
      `${gbp(feeOn(2_000))} on a £20 ticket`,
      `${gbp(feeOn(5_000))} on a £50 ticket`,
      `${CAP} on tickets from ${gbp(Math.ceil(((capMinor - fixedMinor) * 10_000) / percentBp))}`,
    ],
    note: 'Pass it on to buyers, or take it from your price',
  },
  {
    name: 'Payment plans',
    price: '+1%',
    unit: 'on orders paid in instalments',
    points: ['Deposits and monthly payments', 'Automatic retries', 'Buyers manage their own plan'],
    note: 'Coming soon',
  },
] as const;

const FAQ = [
  {
    question: 'Is there a monthly fee or a contract?',
    answer:
      'No. You pay our fee on paid tickets as they sell, and nothing else. Stop whenever you like.',
  },
  {
    question: 'Who pays the fee, me or my buyers?',
    answer:
      'You choose for each event. Added to the buyer’s price, you receive your full ticket price. Taken from your price, buyers pay exactly what you set. Either way, buyers see one all-in price from the first screen.',
  },
  {
    question: 'What does Stripe charge?',
    answer:
      'Payments go through your own Stripe account, and Stripe charges its card processing there, at the rate on its UK pricing page. It depends on the card, so we don’t guess it here.',
  },
  {
    question: 'When do I get paid?',
    answer:
      'Money goes straight to your Stripe account at the moment of sale, and Stripe pays it out to your bank on your Stripe payout schedule. We never hold your ticket money.',
  },
  {
    question: 'What happens to the fee when I refund?',
    answer:
      'You choose whether a refund includes the booking fee, and the dashboard shows the amount before you confirm. Refunding everyone for a cancelled event includes it.',
  },
  {
    question: 'Are any features held back for bigger plans?',
    answer:
      'No. Shared capacity, add-ons, promo codes, refunds, team roles, the audit log and the door app come with every event.',
  },
] as const;

export default function PricingPage() {
  return (
    <main className="flex flex-1 flex-col">
      <FaqStructuredData items={FAQ} />
      <section className="border-b border-separator">
        <Container className="flex flex-col items-start gap-6 py-16 sm:py-24">
          <Eyebrow>Pricing</Eyebrow>
          <Heading level={1} className="max-w-4xl text-5xl leading-[0.95] text-balance sm:text-7xl">
            One fee. Shown up front.
          </Heading>
          <Paragraph className="max-w-2xl text-xl text-pretty text-muted">
            {FEE} per paid ticket, never more than {CAP}. Free events are free. No monthly fee, no
            contract, and every feature on every event.
          </Paragraph>
          <StartLink />
        </Container>
      </section>

      <section aria-label="What it costs" className="border-b border-separator">
        <Container className="grid gap-px overflow-hidden py-16 sm:py-20 lg:grid-cols-3 lg:gap-6">
          {PLANS.map(({ name, price, unit, points, note }) => (
            <article
              key={name}
              className={`flex flex-col gap-6 rounded-xl border p-6 sm:p-8 ${name === 'Paid tickets' ? 'border-accent' : 'border-separator'}`}
            >
              <header className="flex items-center justify-between gap-3">
                <Heading
                  level={2}
                  className="font-sans text-base font-semibold tracking-normal normal-case [font-stretch:100%]"
                >
                  {name}
                </Heading>
                {note === 'Coming soon' && (
                  <span className="rounded-full border border-separator px-2 py-0.5 text-xs text-muted">
                    {note}
                  </span>
                )}
              </header>
              <Paragraph className="flex flex-col gap-1">
                <span className="text-4xl font-semibold tracking-tight tabular-nums">{price}</span>
                <span className="text-sm text-muted">{unit}</span>
              </Paragraph>
              <ul className="flex flex-col gap-3 border-t border-separator pt-6 text-sm">
                {points.map((point) => (
                  <li key={point} className="flex gap-3">
                    <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
                    {point}
                  </li>
                ))}
              </ul>
              {note && note !== 'Coming soon' && (
                <Paragraph size="sm" className="mt-auto text-muted">
                  {note}
                </Paragraph>
              )}
            </article>
          ))}
        </Container>
      </section>

      <section aria-labelledby="calculator-title" className="border-b border-separator">
        <Container className="flex flex-col gap-10 py-16 sm:py-24">
          <SectionHeading eyebrow="Calculator" id="calculator-title" title="See what you receive">
            This runs the same code that charges at checkout, so the figures here are the figures
            you&apos;ll get.
          </SectionHeading>
          <FeeCalculator />
        </Container>
      </section>

      <section aria-labelledby="faq-title">
        <Container className="grid gap-10 py-16 sm:py-24 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
          <SectionHeading eyebrow="Questions" id="faq-title" title="Straight answers" />
          <Faq items={FAQ} />
        </Container>
      </section>

      <ClosingCall title="Free to start. Fair when you sell.">
        Set up your event, connect Stripe and publish. You pay nothing until a paid ticket sells.
      </ClosingCall>
    </main>
  );
}
