import { Check } from '@gravity-ui/icons';
import { Heading, Paragraph } from '@heroui/react';
import { quoteTicket, type FeeSchedule } from '@mela/pricing';
import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';

import { FeeCalculatorSection } from '../../../components/marketing/fee-calculator-section';
import { gbp } from '../../../components/marketing/gbp';
import {
  ClosingCall,
  Container,
  Eyebrow,
  FaqSection,
  FaqStructuredData,
  SectionHeading,
  StartLink,
} from '../../../components/marketing/layout';
import { pageAddresses } from '../../../lib/page-alternates';
import { getStandardFee } from '../../../lib/standard-fee';

/** "1.5% + 35p", as the page writes the fee. */
const feeText = ({ percentBp, fixedMinor }: FeeSchedule) =>
  `${String(percentBp / 100)}% + ${String(fixedMinor)}p`;

/** Every example on the page comes from the code that charges it, on the fee staff have set. */
const feeOn = (priceMinor: number, schedule: FeeSchedule) => {
  const { buyerPaysMinor, organiserReceivesMinor } = quoteTicket(priceMinor, 'PASS_ON', schedule);

  return buyerPaysMinor - organiserReceivesMinor;
};

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale, schedule] = await Promise.all([
    getTranslations('marketing.pricing'),
    getLocale(),
    getStandardFee(),
  ]);

  return {
    title: t('metaTitle'),
    description: t('metaDescription', { fee: feeText(schedule), cap: gbp(schedule.capMinor) }),
    ...pageAddresses('/pricing', locale),
  };
}

const FAQ_KEYS = ['monthly', 'whoPays', 'stripe', 'paid', 'refund', 'gates'] as const;

type PlanCardsProps = { schedule: FeeSchedule };

function PlanCards({ schedule }: PlanCardsProps) {
  const t = useTranslations('marketing.pricing');
  const common = useTranslations('marketing.common');
  const { percentBp, fixedMinor, capMinor } = schedule;
  const FEE = feeText(schedule);
  const CAP = gbp(capMinor);
  const from = gbp(Math.ceil(((capMinor - fixedMinor) * 10_000) / percentBp));
  const plans = [
    {
      id: 'free',
      name: t('free.name'),
      price: '£0',
      unit: t('free.unit'),
      points: [t('free.point1'), t('free.point2'), t('free.point3')],
      note: null,
    },
    {
      id: 'paid',
      name: t('paid.name'),
      price: FEE,
      unit: t('paid.unit', { cap: CAP }),
      points: [
        t('paid.point1', { fee: gbp(feeOn(2_000, schedule)) }),
        t('paid.point2', { fee: gbp(feeOn(5_000, schedule)) }),
        t('paid.point3', { cap: CAP, from }),
      ],
      note: t('paid.note'),
    },
    {
      id: 'instalments',
      name: t('instalments.name'),
      price: '+1%',
      unit: t('instalments.unit'),
      points: [t('instalments.point1'), t('instalments.point2'), t('instalments.point3')],
      note: common('comingSoon'),
    },
  ] as const;

  return (
    <section aria-label={t('costsLabel')} className="border-b border-separator">
      <Container className="grid gap-px overflow-hidden py-16 sm:py-20 lg:grid-cols-3 lg:gap-6">
        {plans.map(({ id, name, price, unit, points, note }) => (
          <article
            key={id}
            className={`flex flex-col gap-6 rounded-xl border p-6 sm:p-8 ${id === 'paid' ? 'border-accent' : 'border-separator'}`}
          >
            <header className="flex items-center justify-between gap-3">
              <Heading level={2} className="text-base font-semibold plain-heading">
                {name}
              </Heading>
              {id === 'instalments' && (
                <span className="rounded-full border border-separator px-2 py-0.5 text-xs text-muted">
                  {note}
                </span>
              )}
            </header>
            <Paragraph className="flex flex-col gap-1">
              <span className="text-4xl font-semibold tracking-tight tabular-nums">{price}</span>
              <span className="text-sm text-muted">{unit}</span>
            </Paragraph>
            <ul className="flex flex-col gap-3 border-t border-separator pt-6 text-sm">
              {points.map((point) => (
                <li key={point} className="flex gap-3">
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
                  {point}
                </li>
              ))}
            </ul>
            {note && id !== 'instalments' && (
              <Paragraph size="sm" className="mt-auto text-muted">
                {note}
              </Paragraph>
            )}
          </article>
        ))}
      </Container>
    </section>
  );
}

export default async function PricingPage() {
  const [t, schedule] = await Promise.all([getTranslations('marketing.pricing'), getStandardFee()]);
  const faq = FAQ_KEYS.map((key) => ({
    question: t(`faq.${key}.question`),
    answer: t(`faq.${key}.answer`),
  }));

  return (
    <main className="flex flex-1 flex-col">
      <FaqStructuredData items={faq} />
      <section className="border-b border-separator">
        <Container className="flex flex-col items-start gap-6 py-16 sm:py-24">
          <Eyebrow>{t('eyebrow')}</Eyebrow>
          <Heading level={1} className="max-w-4xl text-5xl leading-[0.95] text-balance sm:text-7xl">
            {t('heading')}
          </Heading>
          <Paragraph className="max-w-2xl text-xl text-pretty text-muted">
            {t('lead', { fee: feeText(schedule), cap: gbp(schedule.capMinor) })}
          </Paragraph>
          <StartLink />
        </Container>
      </section>

      <PlanCards schedule={schedule} />

      <section aria-labelledby="calculator-title" className="border-b border-separator">
        <Container className="flex flex-col gap-10 py-16 sm:py-24">
          <SectionHeading
            eyebrow={t('calculator.eyebrow')}
            id="calculator-title"
            title={t('calculator.title')}
          >
            {t('calculator.lead')}
          </SectionHeading>
          <FeeCalculatorSection schedule={schedule} />
        </Container>
      </section>

      <FaqSection eyebrow={t('faqEyebrow')} items={faq} title={t('faqTitle')} />

      <ClosingCall title={t('closing.title')}>{t('closing.body')}</ClosingCall>
    </main>
  );
}
