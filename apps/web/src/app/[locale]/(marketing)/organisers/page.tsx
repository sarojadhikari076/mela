import { Heading, Paragraph } from '@heroui/react';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { HeroSection } from '../../../../components/hero-section';
import { BoxOfficeSaleVisual } from '../../../../components/marketing/box-office-visuals';
import { CheckoutVisual } from '../../../../components/marketing/checkout-visuals';
import { EXAMPLE_ABROAD, EXAMPLE_EVENT } from '../../../../components/marketing/example-event';
import { FeatureRow } from '../../../../components/marketing/feature-row';
import { IncludedFeatures } from '../../../../components/marketing/included-features';
import {
  ClosingCall,
  Container,
  Eyebrow,
  FaqSection,
  FaqStructuredData,
  SecondaryLink,
  StartLink,
} from '../../../../components/marketing/layout';
import { OnTheWay, PalaceBand } from '../../../../components/marketing/on-the-way';
import { HardParts, PayStrip } from '../../../../components/marketing/overview-sections';
import { DoorVisual, LiveOrdersVisual } from '../../../../components/marketing/product-visuals';
import { StepList } from '../../../../components/marketing/sections';
import { TourVisual } from '../../../../components/marketing/tour-visuals';
import { Link } from '../../../../i18n/navigation';
import { getClaims } from '../../../../lib/capabilities';
import { pageAddresses } from '../../../../lib/page-alternates';
import { getPublicPricing } from '../../../../lib/public-pricing';

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations('marketing.organisers'), getLocale()]);

  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    ...pageAddresses('/organisers', locale),
  };
}

/** Blocking, for the reason `/pricing` gives: it awaits the cached fees (decision 582). */
export const instant = false;

const LINK = 'font-medium text-foreground text-link';

const FAQ_KEYS = ['start', 'methods', 'payout', 'abroad', 'app', 'signal'] as const;

/** The answers that change once Nepal's wallets take real money (decision 780). */
const WALLET_ANSWERS = {
  methods: 'faq.methods.answerWallets',
  payout: 'faq.payout.answerWallets',
} as const;

/**
 * The organisers' front door (decisions 580 and 783): eight sections, each claim live in
 * production, and what isn't yet under On the way. Its figures follow the same claims.
 */
export default async function OrganisersPage() {
  const [t, common, pricing, claims] = await Promise.all([
    getTranslations('marketing.organisers'),
    getTranslations('marketing.common'),
    getPublicPricing(),
    getClaims(),
  ]);
  const faq = FAQ_KEYS.map((key) => ({
    question: t(`faq.${key}.question`),
    answer:
      claims.wallets && (key === 'methods' || key === 'payout')
        ? t(WALLET_ANSWERS[key])
        : t(`faq.${key}.answer`),
  }));
  const fee = claims.wallets
    ? { currency: 'NPR' as const, priceMinor: EXAMPLE_EVENT.generalMinor }
    : { currency: EXAMPLE_ABROAD.currency, priceMinor: EXAMPLE_ABROAD.generalMinor };

  return (
    <main className="flex flex-1 flex-col">
      <FaqStructuredData items={faq} />
      <HeroSection>
        <div className="flex flex-col items-start gap-7">
          <Eyebrow>{t('eyebrow')}</Eyebrow>
          <Heading level={1} className="text-5xl leading-[0.95] text-balance sm:text-7xl">
            {t('heading')}
          </Heading>
          <Paragraph className="max-w-xl text-xl text-pretty text-muted">
            {claims.wallets && claims.payoutsInNpr ? t('leadWallets') : t('lead')}
          </Paragraph>
          <div className="flex flex-wrap gap-3">
            <StartLink />
            <SecondaryLink href="/pricing">{common('seePricing')}</SecondaryLink>
          </div>
          <Paragraph size="sm" className="text-muted">
            {t('noContract')}
          </Paragraph>
        </div>
        <div className="relative">
          <LiveOrdersVisual
            className="absolute top-16 -left-10 hidden w-80 xl:block"
            wallets={claims.wallets}
          />
          <CheckoutVisual
            className="relative lg:mr-0 xl:mr-4 xl:ml-auto"
            wallets={claims.wallets}
          />
        </div>
      </HeroSection>

      <PayStrip claims={claims} />

      <StepList
        eyebrow={t('how.eyebrow')}
        id="how-title"
        steps={(['create', 'sell', 'paid'] as const).map((key) => ({
          title: t(`how.${key}.title`),
          text:
            key === 'paid' && claims.payoutsInNpr
              ? t('how.paid.textWallets')
              : t(`how.${key}.text`),
        }))}
        title={t('how.title')}
      />

      <Container className="divide-y divide-separator">
        <FeatureRow
          eyebrow={t('currency.eyebrow')}
          index="01"
          link={
            <Link className={LINK} href="/organisers/payments">
              {t('currency.link')}
            </Link>
          }
          title={t('currency.title')}
          visual={<TourVisual />}
        >
          <Paragraph>{t('currency.p1')}</Paragraph>
        </FeatureRow>

        <FeatureRow
          flip
          eyebrow={t('door.eyebrow')}
          index="02"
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
        </FeatureRow>
      </Container>

      <HardParts fee={{ ...fee, schedule: pricing[fee.currency].schedule }} />

      <IncludedFeatures />

      <OnTheWay claims={claims} />

      <PalaceBand />

      <FaqSection eyebrow={t('faqEyebrow')} items={faq} title={t('faqTitle')} />

      <ClosingCall title={t('closing.title')}>{t('closing.body')}</ClosingCall>
    </main>
  );
}
