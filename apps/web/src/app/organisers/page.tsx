import { Heading, Paragraph } from '@heroui/react';
import { DEFAULT_CURRENCY } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { STANDARD_FEE_SCHEDULE } from '@mela/pricing';
import type { Metadata } from 'next';
import Link from 'next/link';

import { HeroSection } from '../../components/hero-section';
import { FeatureRow } from '../../components/marketing/feature-row';
import { IncludedFeatures } from '../../components/marketing/included-features';
import {
  ClosingCall,
  Container,
  Eyebrow,
  SecondaryLink,
  SectionHeading,
  StartLink,
} from '../../components/marketing/layout';
import {
  CapacityVisual,
  DoorVisual,
  FeeVisual,
  LiveOrdersVisual,
  PaymentPlanVisual,
  SalesPulseVisual,
} from '../../components/marketing/product-visuals';

const { percentBp, fixedMinor, capMinor } = STANDARD_FEE_SCHEDULE;
const FEE = `${String(percentBp / 100)}% + ${String(fixedMinor)}p`;
const CAP = formatMoney({ amountMinor: capMinor, currency: DEFAULT_CURRENCY });

export const metadata: Metadata = {
  title: 'Ticketing for festivals and independent events',
  description: `Sell tickets with honest all-in prices, shared capacity, live sales and a door app that works with no signal. ${FEE} per paid ticket, capped at ${CAP}. Free events are free.`,
  alternates: { canonical: '/organisers' },
  openGraph: { url: '/organisers' },
};

const FACTS = [
  { value: FEE, label: `per paid ticket, never more than ${CAP}` },
  { value: '£0', label: 'on free events, however many you give away' },
  { value: '0', label: 'tickets sold that weren’t there. The database refuses' },
  { value: '12 hrs', label: 'of scanning at the door with no signal' },
];

export default function OrganisersPage() {
  return (
    <main className="flex flex-1 flex-col">
      <HeroSection>
        <div className="flex flex-col items-start gap-7">
          <Eyebrow>For festivals and independent events</Eyebrow>
          <Heading level={1} className="text-5xl leading-[0.95] text-balance sm:text-7xl">
            Sell out. Keep every fan.
          </Heading>
          <Paragraph className="max-w-xl text-xl text-pretty text-muted">
            Ticketing that handles the hard parts: honest all-in prices, capacity shared across
            tickets, sales you watch as they happen, and a door app that keeps going when the signal
            doesn&apos;t.
          </Paragraph>
          <div className="flex flex-wrap gap-3">
            <StartLink />
            <SecondaryLink href="/pricing">See pricing</SecondaryLink>
          </div>
          <Paragraph size="sm" className="text-muted">
            No contract and no monthly fee. Free events stay free.
          </Paragraph>
        </div>
        <div className="relative">
          <LiveOrdersVisual />
          <CapacityVisual className="absolute -bottom-10 -left-6 hidden w-72 xl:block" />
        </div>
      </HeroSection>

      <section aria-label="Mela in numbers" className="border-b border-separator">
        <Container>
          <dl className="grid grid-cols-2 lg:grid-cols-4">
            {FACTS.map(({ value, label }, index) => (
              <div
                key={value}
                className={`reveal flex flex-col gap-2 py-8 pr-6 ${index > 0 ? 'lg:border-l lg:border-separator lg:pl-8' : ''} ${index % 2 === 1 ? 'border-l border-separator pl-6 lg:pl-8' : ''} ${index > 1 ? 'border-t border-separator lg:border-t-0' : ''}`}
              >
                <dt className="order-2 text-sm text-pretty text-muted">{label}</dt>
                <dd className="order-1 text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      <Container className="divide-y divide-separator">
        <FeatureRow
          eyebrow="Honest prices"
          index="01"
          link={
            <Link
              className="font-medium text-foreground underline underline-offset-4"
              href="/pricing"
            >
              Work out your fees
            </Link>
          }
          title="The price on the poster is the price at checkout"
          visual={<FeeVisual />}
        >
          <Paragraph>
            UK law now says mandatory fees belong in the headline price. We&apos;ve always worked
            that way. Buyers see one all-in figure from the first screen to the receipt.
          </Paragraph>
          <Paragraph>
            You choose whether our fee is added to your price or taken from it. Either way, you see
            exactly what you&apos;ll receive before you publish.
          </Paragraph>
        </FeatureRow>

        <FeatureRow
          flip
          eyebrow="Capacity that matches reality"
          index="02"
          title="One site limit, every ticket that shares it"
          visual={<CapacityVisual />}
        >
          <Paragraph>
            Weekend passes, day tickets and camping all draw on the real limits of your site, so
            selling one never oversells another.
          </Paragraph>
          <Paragraph>
            Places in someone&apos;s basket are held for 15 minutes, then go back on sale. A
            database constraint is the final guard: when 100 buyers raced for one ticket in our
            tests, exactly one got it.
          </Paragraph>
        </FeatureRow>

        <FeatureRow
          eyebrow="Live sales"
          index="03"
          title="Watch your on-sale as it happens"
          visual={<SalesPulseVisual />}
        >
          <Paragraph>
            Orders, holds, refunds and arrivals appear in your dashboard within seconds, with no
            reloading. Your finance lead sees money, your door team sees the door, and nobody sees
            more than their role allows.
          </Paragraph>
        </FeatureRow>

        <FeatureRow
          flip
          eyebrow="The door"
          index="04"
          link={
            <Link
              className="font-medium text-foreground underline underline-offset-4"
              href="/organisers/check-in"
            >
              How the door app works
            </Link>
          }
          title="A field with no signal is still a door"
          visual={<DoorVisual />}
        >
          <Paragraph>
            The door app installs from the browser, downloads your guest list, and checks every
            ticket&apos;s signature on the phone. Lose signal and it keeps letting people in, then
            syncs and flags any ticket let in at two doors.
          </Paragraph>
        </FeatureRow>

        <FeatureRow
          eyebrow="Payment plans"
          index="05"
          title="A deposit today, the rest in instalments"
          visual={<PaymentPlanVisual />}
        >
          <Paragraph>
            Big festivals sell months ahead, and fans spread the cost. Payment plans are what
            we&apos;re building next: deposits, scheduled payments, automatic retries and a page for
            buyers to manage their own plan.
          </Paragraph>
          <Paragraph>
            Every date and the total are shown before anyone pays, and a plan never costs more
            without saying so.
          </Paragraph>
        </FeatureRow>
      </Container>

      <IncludedFeatures />

      <section
        aria-labelledby="audience-title"
        className="border-t border-separator bg-surface-secondary/40"
      >
        <Container className="grid gap-10 py-16 sm:py-24 lg:grid-cols-2 lg:gap-20">
          <SectionHeading eyebrow="Your audience" id="audience-title" title="Your fans are yours">
            We don&apos;t sell your buyers to other events or put our brand between you and them.
          </SectionHeading>
          <ul className="flex flex-col gap-5 self-end text-lg">
            {[
              'Export every order and attendee, whenever you like',
              'Your name on the event page, as the seller',
              'No marketing in your buyers’ ticket emails',
              'Leave at any time, and take everything with you',
            ].map((line) => (
              <li key={line} className="reveal flex gap-3 border-b border-separator pb-5">
                <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent" />
                {line}
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <ClosingCall title="Your next on-sale, without the spreadsheet">
        Create an event, connect Stripe and start selling. It takes minutes, and it&apos;s free
        until you sell a paid ticket.
      </ClosingCall>
    </main>
  );
}
