import { Heading, Paragraph } from '@heroui/react';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import {
  ClosingCall,
  Container,
  Eyebrow,
  FaqSection,
  FaqStructuredData,
  StartLink,
} from '../../../../components/marketing/layout';
import { MarketPricing } from '../../../../components/marketing/market-pricing';
import { getClaims } from '../../../../lib/capabilities';
import { pageAddresses } from '../../../../lib/page-alternates';
import { getPublicPricing } from '../../../../lib/public-pricing';

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations('marketing.pricing'), getLocale()]);

  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    ...pageAddresses('/pricing', locale),
  };
}

/**
 * Blocking, as `/events` is: the page awaits the cached fees and then its language, which Next's
 * instant-navigation check reads as URL data outside a Suspense boundary. Both are cached, so the
 * page is still built ahead for each language and a navigation to it waits for nothing new;
 * a boundary here would only ever show its fallback in development (decision 582).
 */
export const instant = false;

const FAQ_KEYS = [
  'monthly',
  'whoPays',
  'processing',
  'paid',
  'sms',
  'currencies',
  'refund',
  'gates',
] as const;

/**
 * Mela's fee in every market, from the API as staff have set it (decision 490), one market at a
 * time and Nepal first (decision 582). Every figure on the page comes from the code that charges.
 */
export default async function PricingPage() {
  const [t, pricing, claims] = await Promise.all([
    getTranslations('marketing.pricing'),
    getPublicPricing(),
    getClaims(),
  ]);
  // SMS tickets are a question only once a buyer can ask for them.
  const keys = FAQ_KEYS.filter((key) => key !== 'sms' || claims.smsCountries.length > 0);
  const faq = keys.map((key) => ({
    question: t(`faq.${key}.question`),
    answer: t(`faq.${key}.answer`),
  }));

  return (
    <main className="flex flex-1 flex-col">
      <FaqStructuredData items={faq} />
      <section className="relative overflow-hidden border-b border-separator">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-40 h-[30rem] bg-[radial-gradient(ellipse_at_top,color-mix(in_oklch,var(--accent)_22%,transparent),transparent_65%)]"
        />
        <Container className="relative flex flex-col items-start gap-6 py-16 sm:py-24">
          <Eyebrow>{t('eyebrow')}</Eyebrow>
          <Heading level={1} className="max-w-4xl text-5xl leading-[0.95] text-balance sm:text-7xl">
            {t('heading')}
          </Heading>
          <Paragraph className="max-w-2xl text-xl text-pretty text-muted">{t('lead')}</Paragraph>
          <StartLink />
        </Container>
      </section>

      <section aria-label={t('marketsLabel')} className="border-b border-separator">
        <Container className="py-12 sm:py-16">
          <MarketPricing claims={claims} pricing={pricing} />
        </Container>
      </section>

      <FaqSection eyebrow={t('faqEyebrow')} items={faq} title={t('faqTitle')} />

      {/* Talk to us follows the call; a link to this page would go nowhere. */}
      <ClosingCall secondary={null} title={t('closing.title')}>
        {t('closing.body')}
      </ClosingCall>
    </main>
  );
}
