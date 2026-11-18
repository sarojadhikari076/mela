import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';

import {
  ClosingCall,
  FaqSection,
  FaqStructuredData,
} from '../../../../../components/marketing/layout';
import { DoorVisual } from '../../../../../components/marketing/product-visuals';
import { DetailList, PageHero, StepList } from '../../../../../components/marketing/sections';
import { pageAddresses } from '../../../../../lib/page-alternates';

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations('marketing.checkIn'), getLocale()]);

  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    ...pageAddresses('/organisers/check-in', locale),
  };
}

const STEP_KEYS = ['install', 'pack', 'scan', 'sync'] as const;
const DETAIL_KEYS = ['fullScreen', 'gates', 'staff', 'search', 'undo', 'arrivals'] as const;
const FAQ_KEYS = ['howLong', 'twice', 'lost', 'cost'] as const;

export default function CheckInPage() {
  const t = useTranslations('marketing.checkIn');
  const common = useTranslations('marketing.common');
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
        secondary={{ href: '/pricing', label: common('seePricing') }}
        title={t('heading')}
        visual={<DoorVisual />}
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

      <ClosingCall secondary={null} title={t('closing.title')}>
        {t('closing.body')}
      </ClosingCall>
    </main>
  );
}
