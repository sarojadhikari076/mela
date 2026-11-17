'use client';

import { Chip, Paragraph } from '@heroui/react';
import { languageOf, type BookingSummary, type ForwardBook } from '@mela/contracts';
import { formatMoney, inNepaliDigits } from '@mela/i18n';
import type { Route } from 'next';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { bsMonthTitle } from '../../lib/booking-format';
import { Kpi, KpiGroup } from '../../shared/charts/kpi';
import { Panel } from '../../shared/panel';

import { BookingRows, useSlotText, type Names } from './booking-rows';
import { SaaitPanel, slotsIn } from './forward-book-saait';

export type ForwardBookViewProps = { book: ForwardBook };

/**
 * A venue's home, the forward book (doc 22, P1h; decision 679), phone first: the week's figures,
 * this month's and next month's saait, this week's functions, and who needs a call.
 */
export function ForwardBookView({ book }: ForwardBookViewProps) {
  const t = useTranslations('venue.home');
  const names: Names = {
    halls: Object.fromEntries(book.halls.map(({ id, name }) => [id, name])),
    shifts: Object.fromEntries(book.shifts.map(({ id, name }) => [id, name])),
  };

  return (
    <div className="flex flex-col gap-6">
      <Figures book={book} />
      <div className="grid gap-6 lg:grid-cols-2">
        {book.saait.map((month) => (
          <SaaitPanel
            key={`${String(month.year)}-${String(month.month)}`}
            halls={book.halls}
            month={month}
            names={names}
            shifts={book.shifts}
          />
        ))}
      </div>
      <Section
        empty={t('week.empty')}
        isEmpty={book.functions.length === 0}
        title={t('week.title')}
      >
        <BookingRows bookings={book.functions} names={names} />
      </Section>
      <div className="grid gap-6 lg:grid-cols-2">
        <Listed
          empty={t('lapsing.empty')}
          href="/venue/bookings?tab=held"
          list={book.lapsing}
          names={names}
          title={t('lapsing.title')}
        />
        <Listed
          empty={t('enquiries.empty')}
          href="/venue/bookings?tab=enquiry"
          list={book.enquiries}
          names={names}
          title={t('enquiries.title')}
        />
      </div>
      <Section
        empty={t('waitlist.empty')}
        isEmpty={book.waitlist.count === 0}
        title={t('waitlist.title')}
      >
        <WaitlistRows entries={book.waitlist.items} names={names} />
      </Section>
    </div>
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
          label={t('saaitSold', { month: bsMonthTitle(month.year, month.month, language) })}
          value={t('saaitSoldValue', { sold: month.total.sold, total: slotsIn(month.total) })}
        />
      )}
      <Kpi label={t('lapsing')} value={count(book.lapsing.count)} />
      <Kpi label={t('advances')} value={formatMoney(book.money.heldAdvances)} />
      <Kpi label={t('dueThisWeek')} value={formatMoney(book.money.dueThisWeek)} />
    </KpiGroup>
  );
}

type SectionProps = {
  title: string;
  empty: string;
  isEmpty: boolean;
  action?: ReactNode;
  children: ReactNode;
};

/** A panel that says plainly when it has nothing, rather than showing an empty list. */
function Section({ title, empty, isEmpty, action, children }: SectionProps) {
  return (
    <Panel action={action} title={title}>
      {isEmpty ? (
        <Paragraph className="text-muted" size="sm">
          {empty}
        </Paragraph>
      ) : (
        children
      )}
    </Panel>
  );
}

type ListedProps = {
  title: string;
  empty: string;
  href: Route;
  list: { count: number; items: BookingSummary[] };
  names: Names;
};

/** The first few of a list, with a way to the rest when there are more. */
function Listed({ title, empty, href, list, names }: ListedProps) {
  const t = useTranslations('venue.home');
  const more = list.count > list.items.length;

  return (
    <Section
      action={
        more ? (
          <Link className="text-sm text-accent hover:underline" href={href}>
            {t('seeAll', { count: list.count })}
          </Link>
        ) : undefined
      }
      empty={empty}
      isEmpty={list.count === 0}
      title={title}
    >
      <BookingRows bookings={list.items} names={names} />
    </Section>
  );
}

type WaitlistRowsProps = { entries: ForwardBook['waitlist']['items']; names: Names };

/** Who waits on which slot; one whose slot has freed says so, to be called. */
function WaitlistRows({ entries, names }: WaitlistRowsProps) {
  const t = useTranslations('venue.home.waitlist');
  const slotText = useSlotText(names);

  return (
    <ul
      aria-label={t('title')}
      className="flex flex-col divide-y divide-separator rounded-2xl border border-separator bg-surface px-4"
    >
      {entries.map((entry) => (
        <li key={entry.id}>
          <Link
            className="flex flex-col gap-1 rounded-lg py-3 hover:bg-default/40 focus-visible:outline-2 focus-visible:outline-focus"
            href={`/venue/bookings/${entry.bookingId}`}
          >
            <span className="flex items-center gap-2">
              <span className="grow truncate font-medium">{entry.familyName}</span>
              {entry.freedAt && (
                <Chip color="success" size="sm" variant="soft">
                  {t('freed')}
                </Chip>
              )}
            </span>
            <span className="text-sm text-muted">{t('waitingOn', { slot: slotText(entry) })}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
