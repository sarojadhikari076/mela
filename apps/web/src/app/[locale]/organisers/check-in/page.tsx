import { Heading, Paragraph } from '@heroui/react';
import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';

import {
  ClosingCall,
  Container,
  Eyebrow,
  FaqSection,
  FaqStructuredData,
  SecondaryLink,
  SectionHeading,
  StartLink,
} from '../../../../components/marketing/layout';
import { DoorVisual } from '../../../../components/marketing/product-visuals';
import { pageAddresses } from '../../../../lib/page-alternates';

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
  const faq = FAQ_KEYS.map((key) => ({
    question: t(`faq.${key}.question`),
    answer: t(`faq.${key}.answer`),
  }));

  return (
    <main className="flex flex-1 flex-col">
      <FaqStructuredData items={faq} />
      <section className="border-b border-separator">
        <Container className="grid items-center gap-14 py-16 sm:py-24 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="flex flex-col items-start gap-7">
            <Eyebrow>{t('eyebrow')}</Eyebrow>
            <Heading level={1} className="text-5xl leading-[0.95] text-balance sm:text-7xl">
              {t('heading')}
            </Heading>
            <Paragraph className="max-w-xl text-xl text-pretty text-muted">{t('lead')}</Paragraph>
            <div className="flex flex-wrap gap-3">
              <StartLink />
              <SecondaryLink href="/organisers">{t('everything')}</SecondaryLink>
            </div>
          </div>
          <DoorVisual />
        </Container>
      </section>

      <section aria-labelledby="steps-title" className="border-b border-separator">
        <Container className="flex flex-col gap-12 py-16 sm:py-24">
          <SectionHeading eyebrow={t('stepsEyebrow')} id="steps-title" title={t('stepsTitle')} />
          <ol className="grid gap-px overflow-hidden rounded-xl border border-separator bg-separator sm:grid-cols-2 lg:grid-cols-4">
            {STEP_KEYS.map((key, index) => (
              <li key={key} className="flex flex-col gap-3 bg-background p-6">
                <span className="font-mono text-sm text-accent tabular-nums">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <Heading level={3} className="text-lg font-semibold">
                  {t(`steps.${key}.title`)}
                </Heading>
                <Paragraph size="sm" className="text-pretty text-muted">
                  {t(`steps.${key}.text`)}
                </Paragraph>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section aria-labelledby="details-title" className="border-b border-separator">
        <Container className="grid gap-10 py-16 sm:py-24 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
          <SectionHeading
            eyebrow={t('detailsEyebrow')}
            id="details-title"
            title={t('detailsTitle')}
          />
          <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {DETAIL_KEYS.map((key) => (
              <div key={key} className="flex flex-col gap-1 border-t border-separator pt-4">
                <dt className="font-semibold">{t(`details.${key}.term`)}</dt>
                <dd className="text-sm text-pretty text-muted">{t(`details.${key}.text`)}</dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      <FaqSection eyebrow={t('faqEyebrow')} items={faq} title={t('faqTitle')} />

      <ClosingCall title={t('closing.title')}>{t('closing.body')}</ClosingCall>
    </main>
  );
}
