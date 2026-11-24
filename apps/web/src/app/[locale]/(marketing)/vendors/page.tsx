import { ArrowUp, CircleCheck } from '@gravity-ui/icons';
import { buttonVariants, Paragraph } from '@heroui/react';
import { DisplayTitle } from '@mela/ui';
import type { Metadata } from 'next';
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';

import { HeroSection } from '../../../../components/hero-section';
import {
  ClosingCall,
  Eyebrow,
  FaqSection,
  FaqStructuredData,
} from '../../../../components/marketing/layout';
import { VendorFeatures } from '../../../../components/marketing/vendor-cards';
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
const PROMISES = ['free', 'commission', 'leads'] as const;

/** The words the form needs on the client: its own, and the API's refusals. */
type FormMessages = {
  marketing: { vendors: { form: AbstractIntlMessages } };
  problems: AbstractIntlMessages;
};

type JoinLinkProps = { label: string };

/** Back up to the form, from the foot of the page. */
function JoinLink({ label }: JoinLinkProps) {
  return (
    <a className={buttonVariants({ size: 'lg', className: 'press' })} href="#join">
      <ArrowUp aria-hidden />
      {label}
    </a>
  );
}

/**
 * Mela for function vendors (doc 24, decision 1104), Nepali first like `/palaces`: `/ne/vendors` is
 * what the owner shares at visits and in vendors' groups, with `?from=visit` when a vendor signs up
 * beside him. The form is the page's one job, so it stands in the hero beside a two-line headline
 * and the three promises decision 1088 holds to; below are what a vendor will get, each with the
 * small figure `/palaces` draws for its own, and the questions vendors ask. No date anywhere.
 */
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
      <HeroSection compactAuto>
        {/* Level with the form's top on a desktop, rather than centred on its height. */}
        <div className="flex flex-col items-start gap-7 lg:self-start lg:pt-6">
          <Eyebrow>{t('eyebrow')}</Eyebrow>
          <DisplayTitle size="hero">{t('heading')}</DisplayTitle>
          <Paragraph className="max-w-xl text-xl text-pretty text-muted">{t('lead')}</Paragraph>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {PROMISES.map((key) => (
              <li
                key={key}
                className="flex items-center gap-2 text-sm font-medium whitespace-nowrap"
              >
                <CircleCheck aria-hidden className="size-4 shrink-0 text-success" />
                {t(`promises.${key}`)}
              </li>
            ))}
          </ul>
          <Paragraph size="sm" className="text-muted">
            {t('opening')}
          </Paragraph>
        </div>
        <section
          aria-labelledby="join-title"
          className="scroll-mt-24 rounded-2xl border border-separator bg-surface p-5 text-surface-foreground sm:p-7"
          id="join"
        >
          {/* `marketing` is server-only (client-messages.ts), so the form gets its own words. */}
          <NextIntlClientProvider
            messages={{
              marketing: { vendors: { form: messages.marketing.vendors.form } },
              problems: messages.problems,
            }}
          >
            <VendorInterestForm />
          </NextIntlClientProvider>
        </section>
      </HeroSection>

      <VendorFeatures />

      <FaqSection eyebrow={t('faqEyebrow')} items={faq} title={t('faqTitle')} />

      <ClosingCall actions={<JoinLink label={t('join')} />} title={t('closing.title')}>
        {t('closing.body')}
      </ClosingCall>
    </main>
  );
}
