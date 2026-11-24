import { StarFill } from '@gravity-ui/icons';
import { Heading, Paragraph } from '@heroui/react';
import { languageOf } from '@mela/contracts';
import { bikramSambatMonth } from '@mela/i18n';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Container, SectionHeading } from './layout';
import { money } from './money';
import { CardFigure } from './palace-cards';
import { digitsIn } from './palace-visuals';

const MANGSIR = 8;

/** A family's request as a vendor will see it: what, where, when, the budget, and how many replied. */
function RequestFigure() {
  const t = useTranslations('marketing.vendors.figures');
  const language = languageOf(useLocale());

  return (
    <CardFigure label={t('requestLabel')}>
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="font-semibold">{t('occasion')}</span>
        <span className="text-muted">{t('offers')}</span>
      </div>
      <span className="text-sm">
        {digitsIn(language, 25)} {bikramSambatMonth(MANGSIR, language)} · {t('service')}
      </span>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold tabular-nums">
          {money(12_000_000, 'NPR')}–{money(16_000_000, 'NPR')}
        </span>
        <span className="rounded-md bg-accent px-2 py-1 text-xs font-semibold text-accent-foreground">
          {t('send')}
        </span>
      </div>
    </CardFigure>
  );
}

const WEEK = [22, 23, 24, 25, 26, 27, 28] as const;
const SAAIT: ReadonlySet<number> = new Set([23, 25, 27]);
const BOOKED: ReadonlySet<number> = new Set([23, 27]);

/** A week of Mangsir: saait days dotted, the ones booked filled, the free one outlined. */
function WeekFigure() {
  const t = useTranslations('marketing.vendors.figures');
  const language = languageOf(useLocale());

  return (
    <CardFigure label={t('calendarLabel')}>
      <span className="text-xs font-semibold">{bikramSambatMonth(MANGSIR, language)}</span>
      <ol className="grid grid-cols-7 gap-1 text-center text-xs tabular-nums">
        {WEEK.map((day) => (
          <li
            key={day}
            className={`flex flex-col items-center gap-1 rounded-md py-1.5 ${
              BOOKED.has(day)
                ? 'bg-default font-semibold'
                : SAAIT.has(day)
                  ? 'font-semibold ring-1 ring-accent ring-inset'
                  : 'text-muted'
            }`}
          >
            {digitsIn(language, day)}
            <span
              aria-hidden
              className={`size-1 rounded-full ${SAAIT.has(day) ? 'bg-warning dark:bg-(--brand-marigold)' : 'bg-transparent'}`}
            />
          </li>
        ))}
      </ol>
      <div className="flex gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-sm bg-default" />
          {t('booked')}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-sm ring-1 ring-accent ring-inset" />
          {t('free')}
        </span>
      </div>
    </CardFigure>
  );
}

/** A review from a family who booked through Mela, the only kind there will be. */
function ReviewFigure() {
  const t = useTranslations('marketing.vendors.figures');

  return (
    <CardFigure label={t('reviewLabel')}>
      <div className="flex items-center justify-between gap-3">
        <span aria-hidden className="flex gap-0.5 text-warning dark:text-(--brand-marigold)">
          {[1, 2, 3, 4, 5].map((star) => (
            <StarFill key={star} className="size-3.5" />
          ))}
        </span>
        <span className="rounded-full border border-separator px-2 py-0.5 text-xs whitespace-nowrap text-muted">
          {t('bookedOnMela')}
        </span>
      </div>
      <Paragraph size="sm">{t('quote')}</Paragraph>
      <span className="text-xs text-muted">{t('by')}</span>
    </CardFigure>
  );
}

const FEATURES = [
  { key: 'requests', figure: <RequestFigure /> },
  { key: 'calendar', figure: <WeekFigure /> },
  { key: 'reviews', figure: <ReviewFigure /> },
] as const satisfies readonly { key: string; figure: ReactNode }[];

/**
 * What a vendor will do on Mela, each with the small figure `/palaces` uses for its own: a request
 * that fits, a calendar that can't double-book, and a review only a booking can leave.
 */
export function VendorFeatures() {
  const t = useTranslations('marketing.vendors.features');

  return (
    <section aria-labelledby="features-title" className="border-b border-separator">
      <Container className="flex flex-col gap-12 py-16 sm:py-24">
        <SectionHeading eyebrow={t('eyebrow')} id="features-title" title={t('title')} />
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {FEATURES.map(({ key, figure }) => (
            <li
              key={key}
              className="reveal flex flex-col gap-4 rounded-xl border border-separator bg-surface p-6 text-surface-foreground"
            >
              {figure}
              <div className="flex flex-col gap-2">
                <Heading level={3} className="text-lg font-semibold text-balance">
                  {t(`${key}.title`)}
                </Heading>
                <Paragraph size="sm" className="text-pretty text-muted">
                  {t(`${key}.text`)}
                </Paragraph>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
