import { Paragraph } from '@heroui/react';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import {
  BoxOfficeSaleVisual,
  PrintedTicketVisual,
} from '../../../../../components/marketing/box-office-visuals';
import {
  ClosingCall,
  FaqSection,
  FaqStructuredData,
} from '../../../../../components/marketing/layout';
import {
  DetailList,
  PageHero,
  SplitSection,
  StepList,
} from '../../../../../components/marketing/sections';
import { pageAddresses } from '../../../../../lib/page-alternates';

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations('marketing.boxOffice'), getLocale()]);

  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    ...pageAddresses('/organisers/box-office', locale),
  };
}

const STEP_KEYS = ['allocate', 'invite', 'sell', 'deliver'] as const;
const DETAIL_KEYS = ['stock', 'price', 'takings', 'roles', 'receipt', 'signal'] as const;
const FAQ_KEYS = ['hardware', 'fee', 'agents', 'offline'] as const;

/**
 * Selling in person (decisions 456 to 458, page 580): at the gate, at a counter and through agents,
 * from the door app, out of the same stock as online.
 */
export default async function BoxOfficePage() {
  const t = await getTranslations('marketing.boxOffice');
  const faq = FAQ_KEYS.map((key) => ({
    question: t(`faq.${key}.question`),
    answer: t(`faq.${key}.answer`),
  }));

  return (
    <main className="flex flex-1 flex-col">
      <FaqStructuredData items={faq} />
      <PageHero
        eyebrow={t('eyebrow')}
        lead={t('lead')}
        secondary={{ href: '/organisers', label: t('everything') }}
        title={t('heading')}
        visual={<BoxOfficeSaleVisual />}
      />

      <StepList
        eyebrow={t('stepsEyebrow')}
        id="steps-title"
        steps={STEP_KEYS.map((key) => ({
          title: t(`steps.${key}.title`),
          text: t(`steps.${key}.text`),
        }))}
        title={t('stepsTitle')}
      />

      <SplitSection
        flip
        eyebrow={t('print.eyebrow')}
        id="print-title"
        title={t('print.title')}
        visual={<PrintedTicketVisual />}
      >
        <Paragraph>{t('print.p1')}</Paragraph>
        <Paragraph>{t('print.p2')}</Paragraph>
      </SplitSection>

      <DetailList
        details={DETAIL_KEYS.map((key) => ({
          term: t(`details.${key}.term`),
          text: t(`details.${key}.text`),
        }))}
        eyebrow={t('detailsEyebrow')}
        id="details-title"
        title={t('detailsTitle')}
      />

      <FaqSection eyebrow={t('faqEyebrow')} items={faq} title={t('faqTitle')} />

      <ClosingCall title={t('closing.title')}>{t('closing.body')}</ClosingCall>
    </main>
  );
}
