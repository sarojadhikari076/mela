import { CreditCard, Smartphone, Ticket } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import {
  ClosingCall,
  FaqSection,
  FaqStructuredData,
} from '../../../../components/marketing/layout';
import {
  PayoutStatementVisual,
  TaxInvoiceVisual,
} from '../../../../components/marketing/money-visuals';
import { TourVisual, WalletCheckoutVisual } from '../../../../components/marketing/nepal-visuals';
import { CardGrid, PageHero, SplitSection } from '../../../../components/marketing/sections';
import { Link } from '../../../../i18n/navigation';
import { pageAddresses } from '../../../../lib/page-alternates';

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations('marketing.payments'), getLocale()]);

  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    ...pageAddresses('/organisers/payments', locale),
  };
}

const FAQ_KEYS = ['when', 'fees', 'currency', 'screenshots'] as const;

const PLACES = [
  { key: 'nepal', icon: Smartphone },
  { key: 'abroad', icon: CreditCard },
  { key: 'door', icon: Ticket },
] as const;

/**
 * Money, from the buyer's wallet to the organiser's bank (decision 580): how buyers pay in each
 * place, payouts, refunds, tax and currencies, each with the product's own figure.
 */
export default async function PaymentsPage() {
  const [t, common] = await Promise.all([
    getTranslations('marketing.payments'),
    getTranslations('marketing.common'),
  ]);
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
        visual={<WalletCheckoutVisual />}
      />

      <CardGrid
        cards={PLACES.map(({ key, icon }) => ({
          title: t(`methods.${key}.title`),
          text: t(`methods.${key}.text`),
          icon,
          items: [t(`methods.${key}.item1`), t(`methods.${key}.item2`), t(`methods.${key}.item3`)],
        }))}
        columns={3}
        eyebrow={t('methods.eyebrow')}
        id="methods-title"
        title={t('methods.title')}
      />

      <SplitSection
        eyebrow={t('payouts.eyebrow')}
        id="payouts-title"
        title={t('payouts.title')}
        visual={<PayoutStatementVisual />}
      >
        <Paragraph>{t('payouts.p1')}</Paragraph>
        <Paragraph>{t('payouts.p2')}</Paragraph>
        <Paragraph>{t('payouts.p3')}</Paragraph>
      </SplitSection>

      <SplitSection eyebrow={t('refunds.eyebrow')} id="refunds-title" title={t('refunds.title')}>
        <Paragraph>{t('refunds.p1')}</Paragraph>
        <Paragraph>{t('refunds.p2')}</Paragraph>
      </SplitSection>

      <SplitSection
        flip
        eyebrow={t('tax.eyebrow')}
        id="tax-title"
        title={t('tax.title')}
        visual={<TaxInvoiceVisual />}
      >
        <Paragraph>{t('tax.p1')}</Paragraph>
        <Paragraph>{t('tax.p2')}</Paragraph>
      </SplitSection>

      <SplitSection
        eyebrow={t('currencies.eyebrow')}
        id="currencies-title"
        title={t('currencies.title')}
        visual={<TourVisual />}
      >
        <Paragraph>{t('currencies.p1')}</Paragraph>
        <Link className="font-medium text-foreground text-link" href="/pricing">
          {t('currencies.link')}
        </Link>
      </SplitSection>

      <FaqSection eyebrow={t('faqEyebrow')} items={faq} title={t('faqTitle')} />

      <ClosingCall title={t('closing.title')}>{t('closing.body')}</ClosingCall>
    </main>
  );
}
