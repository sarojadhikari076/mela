import { ArrowDown, Calendar, CircleCheck, Comments, FileText } from '@gravity-ui/icons';
import { buttonVariants, Heading, Paragraph } from '@heroui/react';
import { DisplayTitle } from '@mela/ui';
import type { Metadata } from 'next';
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';

import { HeroSection } from '../../../../components/hero-section';
import {
  ClosingCall,
  Container,
  Eyebrow,
  FaqSection,
  FaqStructuredData,
} from '../../../../components/marketing/layout';
import { CardGrid, DetailList, StepList } from '../../../../components/marketing/sections';
import { VendorInterestForm } from '../../../../components/marketing/vendor-interest-form';
import { pageAddresses } from '../../../../lib/page-alternates';

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations('marketing.vendors'), getLocale()]);

  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    ...pageAddresses('/vendors', locale),
  };
}

const FAQ_KEYS = ['cost', 'when', 'money', 'outside', 'pan'] as const;

type JoinLinkProps = { label: string };

/** The one action on the page, which every call to act scrolls to. */
function JoinLink({ label }: JoinLinkProps) {
  return (
    <a className={buttonVariants({ size: 'lg', className: 'press' })} href="#join">
      <ArrowDown aria-hidden />
      {label}
    </a>
  );
}

/**
 * Mela for function vendors (doc 24, decision 1104), written in Nepali first like `/palaces`:
 * `/ne/vendors` is what the owner shares at visits and in vendors' groups, with `?from=visit`
 * when a vendor signs up beside him. Nothing on it is built for vendors yet, so it promises what
 * the plan holds to (no commission, no charge per lead) and says the rest is coming, with no date.
 */
/** The words the form needs on the client: its own, and the API's refusals. */
type FormMessages = {
  marketing: { vendors: { form: AbstractIntlMessages } };
  problems: AbstractIntlMessages;
};

export default async function VendorsPage() {
  const [t, messages] = await Promise.all([
    getTranslations('marketing.vendors'),
    getMessages() as Promise<FormMessages>,
  ]);
  const faq = FAQ_KEYS.map((key) => ({
    question: t(`faq.${key}.question`),
    answer: t(`faq.${key}.answer`),
  }));

  return (
    <main className="flex flex-1 flex-col">
      <FaqStructuredData items={faq} />
      <HeroSection>
        <div className="flex flex-col items-start gap-7">
          <Eyebrow>{t('eyebrow')}</Eyebrow>
          <DisplayTitle size="hero">{t('heading')}</DisplayTitle>
          <Paragraph className="max-w-xl text-xl text-pretty text-muted">{t('lead')}</Paragraph>
          <JoinLink label={t('join')} />
          <Paragraph size="sm" className="text-muted">
            {t('note')}
          </Paragraph>
        </div>
      </HeroSection>

      <CardGrid
        cards={(['requests', 'offer', 'calendar', 'reviews'] as const).map((key, index) => ({
          title: t(`features.${key}.title`),
          text: t(`features.${key}.text`),
          icon: [Comments, FileText, Calendar, CircleCheck][index],
          tag: t('features.tag'),
        }))}
        eyebrow={t('features.eyebrow')}
        id="features-title"
        title={t('features.title')}
      />

      <StepList
        eyebrow={t('start.eyebrow')}
        id="start-title"
        steps={(['list', 'call', 'requests'] as const).map((key) => ({
          title: t(`start.${key}.title`),
          text: t(`start.${key}.text`),
        }))}
        title={t('start.title')}
      />

      <DetailList
        details={(['commission', 'leads', 'nepali'] as const).map((key) => ({
          term: t(`promises.${key}.title`),
          text: t(`promises.${key}.text`),
        }))}
        eyebrow={t('promises.eyebrow')}
        id="promises-title"
        title={t('promises.title')}
      />

      <section aria-labelledby="join-title" className="border-b border-separator" id="join">
        <Container className="grid grid-cols-1 gap-10 py-16 sm:py-24 lg:grid-cols-[2fr_3fr]">
          <div className="flex flex-col gap-4">
            <Heading
              level={2}
              className="text-3xl leading-[1.05] text-balance sm:text-4xl"
              id="join-title"
            >
              {t('form.title')}
            </Heading>
            <Paragraph className="max-w-md text-lg text-pretty text-muted">
              {t('form.lead')}
            </Paragraph>
          </div>
          <div className="rounded-xl border border-separator bg-surface p-6 text-surface-foreground sm:p-8">
            {/* `marketing` is server-only (client-messages.ts), so the form gets its own words. */}
            <NextIntlClientProvider
              messages={{
                marketing: { vendors: { form: messages.marketing.vendors.form } },
                problems: messages.problems,
              }}
            >
              <VendorInterestForm />
            </NextIntlClientProvider>
          </div>
        </Container>
      </section>

      <FaqSection eyebrow={t('faqEyebrow')} items={faq} title={t('faqTitle')} />

      <ClosingCall actions={<JoinLink label={t('join')} />} title={t('closing.title')}>
        {t('closing.body')}
      </ClosingCall>
    </main>
  );
}
