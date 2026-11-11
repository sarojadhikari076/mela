import { Heading, Paragraph } from '@heroui/react';
import { DEFAULT_CURRENCY } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { STANDARD_FEE_SCHEDULE } from '@mela/pricing';
import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';

import { HeroSection } from '../../../components/hero-section';
import {
  PaymentPlanVisual,
  SalesPulseVisual,
} from '../../../components/marketing/dashboard-visuals';
import { FeatureRow } from '../../../components/marketing/feature-row';
import { IncludedFeatures } from '../../../components/marketing/included-features';
import {
  ClosingCall,
  Container,
  Eyebrow,
  SecondaryLink,
  SectionHeading,
  StartLink,
} from '../../../components/marketing/layout';
import {
  CapacityVisual,
  DoorVisual,
  FeeVisual,
  LiveOrdersVisual,
} from '../../../components/marketing/product-visuals';
import { Link } from '../../../i18n/navigation';
import { pageAddresses } from '../../../lib/page-alternates';

const { percentBp, fixedMinor, capMinor } = STANDARD_FEE_SCHEDULE;
const FEE = `${String(percentBp / 100)}% + ${String(fixedMinor)}p`;
const CAP = formatMoney({ amountMinor: capMinor, currency: DEFAULT_CURRENCY });

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations('marketing.organisers'), getLocale()]);

  return {
    title: t('metaTitle'),
    description: t('metaDescription', { fee: FEE, cap: CAP }),
    ...pageAddresses('/organisers', locale),
  };
}

const LINK = 'font-medium text-foreground text-link';

export default function OrganisersPage() {
  const t = useTranslations('marketing.organisers');
  const common = useTranslations('marketing.common');
  const facts = [
    { value: FEE, label: t('factFee', { cap: CAP }) },
    { value: '£0', label: t('factFree') },
    { value: '0', label: t('factOversell') },
    { value: t('factOfflineValue'), label: t('factOffline') },
  ];

  return (
    <main className="flex flex-1 flex-col">
      <HeroSection>
        <div className="flex flex-col items-start gap-7">
          <Eyebrow>{t('eyebrow')}</Eyebrow>
          <Heading level={1} className="text-5xl leading-[0.95] text-balance sm:text-7xl">
            {t('heading')}
          </Heading>
          <Paragraph className="max-w-xl text-xl text-pretty text-muted">{t('lead')}</Paragraph>
          <div className="flex flex-wrap gap-3">
            <StartLink />
            <SecondaryLink href="/pricing">{common('seePricing')}</SecondaryLink>
          </div>
          <Paragraph size="sm" className="text-muted">
            {t('noContract')}
          </Paragraph>
        </div>
        <div className="relative">
          <LiveOrdersVisual />
          <CapacityVisual className="absolute -bottom-10 -left-6 hidden w-72 xl:block" />
        </div>
      </HeroSection>

      <section aria-label={t('numbers')} className="border-b border-separator">
        <Container>
          <dl className="grid grid-cols-2 lg:grid-cols-4">
            {facts.map(({ value, label }, index) => (
              <div
                key={label}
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
          eyebrow={t('prices.eyebrow')}
          index="01"
          link={
            <Link className={LINK} href="/pricing">
              {t('prices.link')}
            </Link>
          }
          title={t('prices.title')}
          visual={<FeeVisual />}
        >
          <Paragraph>{t('prices.p1')}</Paragraph>
          <Paragraph>{t('prices.p2')}</Paragraph>
        </FeatureRow>

        <FeatureRow
          flip
          eyebrow={t('capacity.eyebrow')}
          index="02"
          title={t('capacity.title')}
          visual={<CapacityVisual />}
        >
          <Paragraph>{t('capacity.p1')}</Paragraph>
          <Paragraph>{t('capacity.p2')}</Paragraph>
        </FeatureRow>

        <FeatureRow
          eyebrow={t('live.eyebrow')}
          index="03"
          title={t('live.title')}
          visual={<SalesPulseVisual />}
        >
          <Paragraph>{t('live.p1')}</Paragraph>
        </FeatureRow>

        <FeatureRow
          flip
          eyebrow={t('door.eyebrow')}
          index="04"
          link={
            <Link className={LINK} href="/organisers/check-in">
              {t('door.link')}
            </Link>
          }
          title={t('door.title')}
          visual={<DoorVisual />}
        >
          <Paragraph>{t('door.p1')}</Paragraph>
        </FeatureRow>

        <FeatureRow
          eyebrow={t('plans.eyebrow')}
          index="05"
          title={t('plans.title')}
          visual={<PaymentPlanVisual />}
        >
          <Paragraph>{t('plans.p1')}</Paragraph>
          <Paragraph>{t('plans.p2')}</Paragraph>
        </FeatureRow>
      </Container>

      <IncludedFeatures />

      <section
        aria-labelledby="audience-title"
        className="border-t border-separator bg-surface-secondary/40"
      >
        <Container className="grid gap-10 py-16 sm:py-24 lg:grid-cols-2 lg:gap-20">
          <SectionHeading
            eyebrow={t('audience.eyebrow')}
            id="audience-title"
            title={t('audience.title')}
          >
            {t('audience.lead')}
          </SectionHeading>
          <ul className="flex flex-col gap-5 self-end text-lg">
            {(['line1', 'line2', 'line3', 'line4'] as const).map((line) => (
              <li key={line} className="reveal flex gap-3 border-b border-separator pb-5">
                <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent" />
                {t(`audience.${line}`)}
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <ClosingCall title={t('closing.title')}>{t('closing.body')}</ClosingCall>
    </main>
  );
}
