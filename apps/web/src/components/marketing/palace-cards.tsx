import { Heading, Paragraph } from '@heroui/react';
import { languageOf } from '@mela/contracts';
import { bikramSambatMonth } from '@mela/i18n';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Container, SectionHeading } from './layout';
import { money } from './money';
import { digitsIn } from './palace-visuals';

export type CardFigureProps = { label: string; children: ReactNode };

/** The small figure at the top of each feature card on `/palaces` and `/vendors`, on the card's own surface. */
export function CardFigure({ label, children }: CardFigureProps) {
  return (
    <figure
      aria-label={label}
      className="flex min-h-28 flex-col justify-center gap-2 rounded-lg border border-separator bg-background p-3"
    >
      {children}
    </figure>
  );
}

const WEEK = [14, 15, 16, 17, 18, 19, 20] as const;
const SAAIT: ReadonlySet<number> = new Set([16, 17]);

/** A week of Mangsir, its saait days marked, as the calendar's top row. */
function MonthStripFigure() {
  const t = useTranslations('marketing.palaces');
  const language = languageOf(useLocale());

  return (
    <CardFigure label={t('calendar.label')}>
      <span className="text-xs font-semibold">{bikramSambatMonth(8, language)}</span>
      <ol className="grid grid-cols-7 gap-1 text-center text-xs tabular-nums">
        {WEEK.map((day) => (
          <li
            key={day}
            className={`rounded-md py-1.5 ${SAAIT.has(day) ? 'bg-default font-semibold' : 'text-muted'}`}
          >
            {digitsIn(language, day)}
          </li>
        ))}
      </ol>
    </CardFigure>
  );
}

/** A quote as a family receives it: a plain chat bubble with the link's preview, no app's brand. */
function QuoteMessageFigure() {
  const t = useTranslations('marketing.palaces.figures');

  return (
    <CardFigure label={t('quoteLabel')}>
      <Paragraph size="xs" className="max-w-[90%] rounded-2xl rounded-tl-md bg-default px-3 py-2">
        {t('quoteMessage')}
      </Paragraph>
      <div className="max-w-[90%] rounded-lg border border-separator px-3 py-2">
        <span className="block text-xs font-semibold">{t('quoteTitle')}</span>
        <span className="block text-sm font-semibold tabular-nums">{money(74_500_000, 'NPR')}</span>
      </div>
    </CardFigure>
  );
}

/** An advance's receipt: its number, the BS date, the venue's own bill number and the cashier. */
function ReceiptFigure() {
  const t = useTranslations('marketing.palaces.figures');
  const language = languageOf(useLocale());

  return (
    <CardFigure label={t('receiptLabel')}>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold">{t('receipt')}</span>
        <span className="font-mono text-muted">{t('receiptNo', { number: 'UP-0042' })}</span>
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs text-muted">{t('advance')}</span>
        <span className="text-sm font-semibold tabular-nums">{money(15_000_000, 'NPR')}</span>
      </div>
      <div className="flex flex-wrap justify-between gap-x-3 text-xs text-muted">
        <span>
          {digitsIn(language, 2)} {bikramSambatMonth(8, language)} {digitsIn(language, 2083)}
        </span>
        <span>{t('billNo', { number: '1187' })}</span>
        <span>{t('takenBy', { name: 'Rita' })}</span>
      </div>
    </CardFigure>
  );
}

const ARRIVED = 312;
const EXPECTED = 340;

/** The family pack's arrival count, muted, as a preview of something not built yet. */
function ArrivalsFigure() {
  const t = useTranslations('marketing.palaces.figures');
  const language = languageOf(useLocale());

  return (
    <CardFigure label={t('arrivedLabel')}>
      <span className="text-sm font-semibold text-muted tabular-nums">
        {t('arrived', {
          arrived: digitsIn(language, ARRIVED),
          expected: digitsIn(language, EXPECTED),
        })}
      </span>
      <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-default">
        <span
          className="block h-full rounded-full bg-muted"
          style={{ width: `${String(Math.round((ARRIVED / EXPECTED) * 100))}%` }}
        />
      </span>
    </CardFigure>
  );
}

const FEATURES = [
  { key: 'calendar', figure: <MonthStripFigure />, soon: false },
  { key: 'quote', figure: <QuoteMessageFigure />, soon: false },
  { key: 'receipt', figure: <ReceiptFigure />, soon: false },
  { key: 'family', figure: <ArrivalsFigure />, soon: true },
] as const satisfies readonly { key: string; figure: ReactNode; soon: boolean }[];

/** The four things the booking book does, each with its own small figure; the family pack is P2. */
export function PalaceFeatures() {
  const t = useTranslations('marketing.palaces');
  const common = useTranslations('marketing.common');

  return (
    <section aria-labelledby="features-title" className="border-b border-separator">
      <Container className="flex flex-col gap-12 py-16 sm:py-24">
        <SectionHeading
          eyebrow={t('features.eyebrow')}
          id="features-title"
          title={t('features.title')}
        />
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {FEATURES.map(({ key, figure, soon }) => (
            <li
              key={key}
              className="reveal flex flex-col gap-4 rounded-xl border border-separator bg-surface p-6 text-surface-foreground"
            >
              {figure}
              <div className="flex flex-col gap-2">
                {soon && (
                  <span className="chip self-start rounded-full border border-separator px-2 py-0.5 text-xs whitespace-nowrap text-muted">
                    {common('comingSoon')}
                  </span>
                )}
                <Heading level={3} className="text-lg font-semibold text-balance">
                  {t(`features.${key}.title`)}
                </Heading>
                <Paragraph size="sm" className="text-pretty text-muted">
                  {t(`features.${key}.text`)}
                </Paragraph>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
