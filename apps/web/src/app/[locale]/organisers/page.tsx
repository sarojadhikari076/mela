import { Calendar, Globe, MusicNote, Persons } from '@gravity-ui/icons';
import { Heading, Paragraph } from '@heroui/react';
import { DEFAULT_CURRENCY } from '@mela/contracts';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { HeroSection } from '../../../components/hero-section';
import { BoxOfficeSaleVisual } from '../../../components/marketing/box-office-visuals';
import { FeatureRow } from '../../../components/marketing/feature-row';
import { IncludedFeatures } from '../../../components/marketing/included-features';
import {
  ClosingCall,
  Container,
  Eyebrow,
  FaqSection,
  FaqStructuredData,
  SecondaryLink,
  SectionHeading,
  StartLink,
} from '../../../components/marketing/layout';
import { feeText } from '../../../components/marketing/money';
import { PayoutStatementVisual } from '../../../components/marketing/money-visuals';
import { SmsTicketVisual, WalletCheckoutVisual } from '../../../components/marketing/nepal-visuals';
import { HardParts, PayStrip } from '../../../components/marketing/overview-sections';
import { DoorVisual, LiveOrdersVisual } from '../../../components/marketing/product-visuals';
import { CardGrid, DetailList, FactRow, StepList } from '../../../components/marketing/sections';
import { Link } from '../../../i18n/navigation';
import { pageAddresses } from '../../../lib/page-alternates';
import { getPublicPricing } from '../../../lib/public-pricing';

/** The fee in Nepal and in the UK, as the description and the cost question quote them. */
async function quotedFees() {
  const pricing = await getPublicPricing();

  return {
    pricing,
    npr: feeText(pricing.NPR.schedule, 'NPR'),
    gbp: feeText(pricing[DEFAULT_CURRENCY].schedule, DEFAULT_CURRENCY),
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale, { npr, gbp }] = await Promise.all([
    getTranslations('marketing.organisers'),
    getLocale(),
    quotedFees(),
  ]);

  return {
    title: t('metaTitle'),
    description: t('metaDescription', { npr, gbp }),
    ...pageAddresses('/organisers', locale),
  };
}

/** Blocking, for the reason `/pricing` gives: it awaits the cached fees (decision 582). */
export const instant = false;

const LINK = 'font-medium text-foreground text-link';

const FAQ_KEYS = ['start', 'methods', 'payout', 'abroad', 'app', 'signal', 'cost', 'data'] as const;

/**
 * The organisers' front door (decision 580): Nepal and Nepalis abroad first, the UK alongside.
 * Every claim on it is built and tested, and what isn't yet is under On the way, marked so.
 */
export default async function OrganisersPage() {
  const [t, { pricing, npr, gbp }] = await Promise.all([
    getTranslations('marketing.organisers'),
    quotedFees(),
  ]);
  const common = await getTranslations('marketing.common');
  const faq = FAQ_KEYS.map((key) => ({
    question: t(`faq.${key}.question`),
    answer: t(`faq.${key}.answer`, { npr, gbp }),
  }));

  return (
    <main className="flex flex-1 flex-col">
      <FaqStructuredData items={faq} />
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
          <LiveOrdersVisual className="absolute top-16 -left-10 hidden w-80 xl:block" />
          <WalletCheckoutVisual className="relative lg:mr-0 xl:mr-4 xl:ml-auto" />
        </div>
      </HeroSection>

      <PayStrip />

      <FactRow
        facts={[
          { value: '7', label: t('factCurrencies') },
          { value: '0', label: t('factOversell') },
          { value: t('factOfflineValue'), label: t('factOffline') },
          { value: '2', label: t('factLanguages') },
        ]}
        label={t('numbers')}
      />

      <StepList
        eyebrow={t('how.eyebrow')}
        id="how-title"
        steps={(['create', 'sell', 'paid'] as const).map((key) => ({
          title: t(`how.${key}.title`),
          text: t(`how.${key}.text`),
        }))}
        title={t('how.title')}
      />

      <Container className="divide-y divide-separator">
        <FeatureRow
          eyebrow={t('pay.eyebrow')}
          index="01"
          link={
            <Link className={LINK} href="/organisers/payments">
              {t('pay.link')}
            </Link>
          }
          title={t('pay.title')}
          visual={<PayoutStatementVisual />}
        >
          <Paragraph>{t('pay.p1')}</Paragraph>
          <Paragraph>{t('pay.p2')}</Paragraph>
        </FeatureRow>

        <FeatureRow
          flip
          eyebrow={t('sms.eyebrow')}
          index="02"
          title={t('sms.title')}
          visual={<SmsTicketVisual />}
        >
          <Paragraph>{t('sms.p1')}</Paragraph>
          <Paragraph>{t('sms.p2')}</Paragraph>
        </FeatureRow>

        <FeatureRow
          eyebrow={t('boxOffice.eyebrow')}
          index="03"
          link={
            <Link className={LINK} href="/organisers/box-office">
              {t('boxOffice.link')}
            </Link>
          }
          title={t('boxOffice.title')}
          visual={<BoxOfficeSaleVisual />}
        >
          <Paragraph>{t('boxOffice.p1')}</Paragraph>
          <Paragraph>{t('boxOffice.p2')}</Paragraph>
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
      </Container>

      <HardParts rupeeFee={pricing.NPR.schedule} />

      <CardGrid
        cards={(
          [
            { key: 'concerts', icon: MusicNote },
            { key: 'festivals', icon: Calendar },
            { key: 'community', icon: Persons },
            { key: 'tours', icon: Globe },
          ] as const
        ).map(({ key, icon }) => ({
          title: t(`audiences.${key}.title`),
          text: t(`audiences.${key}.text`),
          icon,
        }))}
        eyebrow={t('audiences.eyebrow')}
        id="audiences-title"
        title={t('audiences.title')}
      />

      <section
        aria-labelledby="found-title"
        className="border-b border-separator bg-surface-secondary/40"
      >
        <Container className="grid grid-cols-1 gap-10 py-16 sm:py-24 lg:grid-cols-2 lg:gap-20">
          <SectionHeading eyebrow={t('found.eyebrow')} id="found-title" title={t('found.title')} />
          <div className="reveal flex flex-col gap-4 self-end text-lg text-pretty text-muted">
            <Paragraph>{t('found.p1')}</Paragraph>
            <Paragraph>{t('found.p2')}</Paragraph>
            <Link className={LINK} href="/events">
              {t('found.link')}
            </Link>
          </div>
        </Container>
      </section>

      <DetailList
        details={(['race', 'access', 'once', 'exports'] as const).map((key) => ({
          term: t(`proof.${key}.value`),
          text: t(`proof.${key}.text`),
        }))}
        figures
        eyebrow={t('proof.eyebrow')}
        id="proof-title"
        title={t('proof.title')}
      />

      <IncludedFeatures />

      <CardGrid
        cards={(['plans', 'seating', 'qr', 'messaging'] as const).map((key) => ({
          title: t(`next.${key}.title`),
          text: t(`next.${key}.text`),
          tag: common('comingSoon'),
        }))}
        eyebrow={t('next.eyebrow')}
        id="next-title"
        lead={t('next.lead')}
        title={t('next.title')}
      />

      <FaqSection eyebrow={t('faqEyebrow')} items={faq} title={t('faqTitle')} />

      <ClosingCall title={t('closing.title')}>{t('closing.body')}</ClosingCall>
    </main>
  );
}
