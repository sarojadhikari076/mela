import { CreditCard, Smartphone, Ticket } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { CheckoutVisual } from '../../../../../components/marketing/checkout-visuals';
import {
  ClosingCall,
  FaqSection,
  FaqStructuredData,
} from '../../../../../components/marketing/layout';
import {
  PayoutStatementVisual,
  TaxInvoiceVisual,
} from '../../../../../components/marketing/money-visuals';
import { CardGrid, PageHero, SplitSection } from '../../../../../components/marketing/sections';
import { TourVisual } from '../../../../../components/marketing/tour-visuals';
import { Link } from '../../../../../i18n/navigation';
import { getClaims } from '../../../../../lib/capabilities';
import { pageAddresses } from '../../../../../lib/page-alternates';

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations('marketing.payments'), getLocale()]);

  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    ...pageAddresses('/organisers/payments', locale),
  };
}

/** Blocking, for the reason `/pricing` gives: it awaits the cached capabilities. */
export const instant = false;

/** Card sales are what production takes; the wallet questions wait for the wallets. */
const CARD_FAQ = ['cardsWhen', 'cardsFees', 'currency'] as const;
const WALLET_FAQ = ['when', 'fees', 'currency', 'screenshots'] as const;

const PLACES = [
  { key: 'abroad', icon: CreditCard },
  { key: 'door', icon: Ticket },
  { key: 'nepal', icon: Smartphone },
] as const;

/**
 * Money, from the buyer's payment to the organiser's account (decisions 580 and 783): live methods
 * first, Nepal's marked as coming until its wallets take real rupees.
 */
export default async function PaymentsPage() {
  const [t, common, claims] = await Promise.all([
    getTranslations('marketing.payments'),
    getTranslations('marketing.common'),
    getClaims(),
  ]);
  const faq = (claims.wallets ? WALLET_FAQ : CARD_FAQ).map((key) => ({
    question: t(`faq.${key}.question`),
    answer: t(`faq.${key}.answer`),
  }));

  return (
    <main className="flex flex-1 flex-col">
      <FaqStructuredData items={faq} />
      <PageHero
        eyebrow={t('eyebrow')}
        lead={claims.wallets ? t('leadWallets') : t('lead')}
        secondary={{ href: '/pricing', label: common('seePricing') }}
        title={claims.wallets ? t('headingWallets') : t('heading')}
        visual={<CheckoutVisual wallets={claims.wallets} />}
      />

      <CardGrid
        cards={PLACES.map(({ key, icon }) => ({
          title: t(`methods.${key}.title`),
          text: t(`methods.${key}.text`),
          icon,
          items: [t(`methods.${key}.item1`), t(`methods.${key}.item2`), t(`methods.${key}.item3`)],
          ...(key === 'nepal' && !claims.wallets && { tag: common('comingSoon') }),
        }))}
        columns={3}
        eyebrow={t('methods.eyebrow')}
        id="methods-title"
        title={t('methods.title')}
      />

      {/* Rupee payouts and tax invoices are built, so they read as a preview until they're live. */}
      <SplitSection
        eyebrow={claims.payoutsInNpr ? t('nepal.eyebrow') : common('comingSoon')}
        id="nepal-title"
        title={t('nepal.title')}
        visual={claims.payoutsInNpr ? <PayoutStatementVisual /> : <TaxInvoiceVisual />}
      >
        <Paragraph>{t('nepal.p1')}</Paragraph>
        <Paragraph>{t('nepal.p2')}</Paragraph>
      </SplitSection>

      <SplitSection eyebrow={t('refunds.eyebrow')} id="refunds-title" title={t('refunds.title')}>
        <Paragraph>{claims.wallets ? t('refunds.p1') : t('refunds.p1Cards')}</Paragraph>
        <Paragraph>{t('refunds.p2')}</Paragraph>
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
