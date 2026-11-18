import { Heading, Paragraph } from '@heroui/react';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { HeroSection } from '../../../../components/hero-section';
import {
  ClosingCall,
  Container,
  Eyebrow,
  FaqSection,
  FaqStructuredData,
} from '../../../../components/marketing/layout';
import { PalaceFeatures } from '../../../../components/marketing/palace-cards';
import {
  ForwardBookVisual,
  SaaitCalendarVisual,
} from '../../../../components/marketing/palace-visuals';
import { SplitSection, StepList } from '../../../../components/marketing/sections';
import { VenueContact } from '../../../../components/marketing/venue-contact';
import { toScriptJson } from '../../../../lib/event-structured-data';
import { pageAddresses } from '../../../../lib/page-alternates';
import { SITE_NAME, siteUrl } from '../../../../lib/site';

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations('marketing.palaces'), getLocale()]);

  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    ...pageAddresses('/palaces', locale),
  };
}

const FAQ_KEYS = ['money', 'vat', 'halls', 'internet'] as const;

/**
 * Mela for party palaces and banquet halls (decision 785), written in Nepali first: `/ne/palaces`
 * is the address every outreach message sends. Palaces are set up by hand, so every action is a
 * conversation, and every claim is the booking book that's built (doc 22, P1). No price.
 */
export default async function PalacesPage() {
  const [t, locale] = await Promise.all([getTranslations('marketing.palaces'), getLocale()]);
  const faq = FAQ_KEYS.map((key) => ({
    question: t(`faq.${key}.question`),
    answer: t(`faq.${key}.answer`),
  }));
  const software = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: `${SITE_NAME} for venues`,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    areaServed: 'NP',
    inLanguage: ['ne', 'en'],
    description: t('metaDescription'),
    url: `${siteUrl()}${locale === 'ne' ? '/ne' : ''}/palaces`,
  };

  return (
    <main className="flex flex-1 flex-col">
      <FaqStructuredData items={faq} />
      <script
        dangerouslySetInnerHTML={{ __html: toScriptJson(software) }}
        id="software-ld"
        type="application/ld+json"
      />
      <HeroSection>
        <div className="flex flex-col items-start gap-7">
          <Eyebrow>{t('eyebrow')}</Eyebrow>
          <Heading level={1} className="text-5xl leading-[0.95] text-balance sm:text-7xl">
            {t('heading')}
          </Heading>
          <Paragraph className="max-w-xl text-xl text-pretty text-muted">{t('lead')}</Paragraph>
          <div className="flex flex-wrap gap-3">
            <VenueContact />
          </div>
          <Paragraph size="sm" className="text-muted">
            {t('note')}
          </Paragraph>
        </div>
        <SaaitCalendarVisual className="lg:mr-0 xl:mr-4 xl:ml-auto" />
      </HeroSection>

      <PalaceFeatures />

      <SplitSection
        eyebrow={t('book.eyebrow')}
        id="book-title"
        title={t('book.title')}
        visual={<ForwardBookVisual />}
      >
        <Paragraph>{t('book.body')}</Paragraph>
      </SplitSection>

      <StepList
        eyebrow={t('start.eyebrow')}
        id="start-title"
        steps={(['visit', 'team', 'count'] as const).map((key) => ({
          title: t(`start.${key}.title`),
          text: t(`start.${key}.text`),
        }))}
        title={t('start.title')}
      />

      <section aria-labelledby="founding-title" className="border-b border-separator">
        <Container className="py-16 sm:py-20">
          <div className="reveal flex flex-col items-start gap-5 rounded-xl border border-separator p-6 sm:p-10">
            <Heading
              level={2}
              className="max-w-2xl text-3xl leading-[1.05] text-balance sm:text-4xl"
              id="founding-title"
            >
              {t('founding.title')}
            </Heading>
            <Paragraph className="max-w-xl text-lg text-pretty text-muted">
              {t('founding.body')}
            </Paragraph>
            <div className="flex flex-wrap gap-3">
              <VenueContact />
            </div>
          </div>
        </Container>
      </section>

      <FaqSection eyebrow={t('faqEyebrow')} items={faq} title={t('faqTitle')} />

      <ClosingCall actions={<VenueContact />} title={t('closing.title')}>
        {t('closing.body')}
      </ClosingCall>
    </main>
  );
}
