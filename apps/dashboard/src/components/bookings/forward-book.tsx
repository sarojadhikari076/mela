'use client';

import { ChevronRight } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import { languageOf, type ForwardBook } from '@mela/contracts';
import { bikramSambatMonth, formatMoney, inNepaliDigits } from '@mela/i18n';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { whenInNepal } from '../../lib/booking-format';
import { needsYou, type NeedsYouRow } from '../../lib/needs-you';
import { Kpi, KpiGroup } from '../../shared/charts/kpi';
import { Panel } from '../../shared/panel';

import { BookingRows, useSlotText, type Names } from './booking-rows';
import { SaaitPanel, slotsIn } from './forward-book-saait';

export type ForwardBookViewProps = { book: ForwardBook };

/**
 * A venue's home, the forward book (doc 22, P1h; decision 679; laid out in 824): the week's
 * figures, this week's functions beside who needs a call, then the saait months. On a phone the
 * calls come first, because they are what the manager acts on; from 840px the figures lead.
 */
export function ForwardBookView({ book }: ForwardBookViewProps) {
  const t = useTranslations('venue.home');
  const names: Names = {
    halls: Object.fromEntries(book.halls.map(({ id, name }) => [id, name])),
    shifts: Object.fromEntries(book.shifts.map(({ id, name }) => [id, name])),
  };
  const withDays = book.saait.filter(({ known, days }) => !known || days.length > 0);
  const without = book.saait.filter(({ known, days }) => known && days.length === 0);

  return (
    <div className="grid items-start gap-6 @expanded/page:grid-cols-2">
      <div className="min-w-0 @expanded/page:col-start-2 @expanded/page:row-start-2">
        <NeedsYou book={book} names={names} />
      </div>
      <div className="min-w-0 @expanded/page:col-span-2 @expanded/page:row-start-1">
        <Figures book={book} />
      </div>
      <Panel
        className="@expanded/page:col-start-1 @expanded/page:row-start-2"
        title={t('week.title')}
      >
        {book.functions.length === 0 ? (
          <Paragraph className="text-muted" size="sm">
            {t('week.empty')}
          </Paragraph>
        ) : (
          <BookingRows bookings={book.functions} names={names} />
        )}
      </Panel>
      <div className="flex min-w-0 flex-col gap-6 @expanded/page:col-span-2 @expanded/page:row-start-3">
        {withDays.map((month, index) => (
          <SaaitPanel
            key={`${String(month.year)}-${String(month.month)}`}
            // A month with no saait days is one line in the first card, not a card of its own.
            empty={index === 0 ? without : []}
            halls={book.halls}
            month={month}
            names={names}
            shifts={book.shifts}
          />
        ))}
        {withDays.length === 0 && <NoSaait months={without} />}
      </div>
    </div>
  );
}

type NoSaaitProps = { months: ForwardBook['saait'] };

/** Months with no saait days at all, said in a line each when no month around them has any. */
function NoSaait({ months }: NoSaaitProps) {
  const t = useTranslations('venue.home.saait');
  const language = languageOf(useLocale());

  return (
    <Panel title={t('heading')}>
      {months.map(({ year, month }) => (
        <Paragraph key={`${String(year)}-${String(month)}`} className="text-muted" size="sm">
          {t('none', {
            month: `${bikramSambatMonth(month, language)} ${language === 'ne' ? inNepaliDigits(year) : String(year)}`,
          })}
        </Paragraph>
      ))}
    </Panel>
  );
}

/** The week in numbers, the money from P1f's payments among them. */
function Figures({ book }: ForwardBookViewProps) {
  const t = useTranslations('venue.home.figures');
  const language = languageOf(useLocale());
  const [month] = book.saait;
  const count = (value: number) => (language === 'ne' ? inNepaliDigits(value) : String(value));

  return (
    <KpiGroup isStacked columns={month ? 5 : 4}>
      <Kpi label={t('functions')} value={count(book.functions.length)} />
      {month && (
        <Kpi
          label={t('saaitSold', { month: bikramSambatMonth(month.month, language) })}
          value={t('saaitSoldValue', { sold: month.total.sold, total: slotsIn(month.total) })}
        />
      )}
      <Kpi label={t('lapsing')} value={count(book.lapsing.count)} />
      <Kpi label={t('advances')} value={formatMoney(book.money.heldAdvances)} />
      <Kpi label={t('dueThisWeek')} value={formatMoney(book.money.dueThisWeek)} />
    </KpiGroup>
  );
}

type NeedsYouProps = { book: ForwardBook; names: Names };

/**
 * Holds ending soon, slots come free, enquiries with no hold and families waiting, as one list of
 * calls, a family once by its most urgent reason, each with the one thing to do (decision 824).
 */
function NeedsYou({ book, names }: NeedsYouProps) {
  const t = useTranslations('venue.home.needs');
  const rows = needsYou(book);
  const more =
    book.lapsing.count -
    book.lapsing.items.length +
    (book.enquiries.count - book.enquiries.items.length) +
    (book.waitlist.count - book.waitlist.items.length);

  return (
    <Panel
      action={
        more > 0 ? (
          <Link className="text-sm text-accent hover:underline" href="/venue/bookings">
            {t('more', { count: more })}
          </Link>
        ) : undefined
      }
      title={t('title')}
    >
      {rows.length === 0 ? (
        <Paragraph className="text-muted" size="sm">
          {t('empty')}
        </Paragraph>
      ) : (
        <ul aria-label={t('title')} className="flex flex-col divide-y divide-separator">
          {rows.map((row) => (
            <li key={row.bookingId}>
              <NeedsYouLine names={names} row={row} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

type NeedsYouLineProps = { row: NeedsYouRow; names: Names };

function NeedsYouLine({ row, names }: NeedsYouLineProps) {
  const t = useTranslations('venue.home.needs');
  const language = languageOf(useLocale());
  const slotText = useSlotText(names);
  const why: Record<NeedsYouRow['reason'], ReactNode> = {
    lapsing: t('lapsing', { when: row.heldUntil ? whenInNepal(row.heldUntil, language) : '' }),
    freed: t('freed', { slot: row.slot ? slotText(row.slot) : '' }),
    enquiry: t('enquiry'),
    waiting: t('waiting', { slot: row.slot ? slotText(row.slot) : '' }),
  };

  return (
    <Link
      className="flex items-center gap-3 rounded-lg py-3 hover:bg-default/40 focus-visible:outline-2 focus-visible:outline-focus"
      href={`/venue/bookings/${row.bookingId}`}
    >
      <span className="flex min-w-0 grow flex-col gap-0.5">
        <span className="truncate font-medium">{row.familyName}</span>
        <span
          className={`truncate text-sm ${row.reason === 'lapsing' || row.reason === 'freed' ? 'text-warning' : 'text-muted'}`}
        >
          {why[row.reason]}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-0.5 text-sm font-medium text-accent">
        {t(`act.${row.reason}`)}
        <ChevronRight aria-hidden className="size-3.5" />
      </span>
    </Link>
  );
}
