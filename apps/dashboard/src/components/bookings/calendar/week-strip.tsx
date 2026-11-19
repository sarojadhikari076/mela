'use client';

import { ToggleButton, ToggleButtonGroup } from '@heroui/react';
import type { Calendar, CalendarDay } from '@mela/contracts';
import { inNepaliDigits } from '@mela/i18n';
import { useEffect, useRef } from 'react';

import { bsMonthTitle, weekdayName } from '../../../lib/booking-format';
import { fullnessOf, hasFunction, weekdayOf, weeksOf } from '../../../lib/venue-calendar';

import { SaaitTag } from './saait-tag';
import { useCalendarWords } from './use-calendar-words';

export type WeekStripProps = {
  calendar: Calendar;
  halls: Calendar['halls'];
  saaitOnly: boolean;
  selected: string;
  onSelect: (date: string) => void;
};

/**
 * A phone's month (decision 820): a week of days at a time, swiped sideways, each with a dot when a
 * family has a hall and a bar for how full it is; the day list under it answers in words. With
 * saait days only, the strip is just those days, in order.
 */
export function WeekStrip({ calendar, halls, saaitOnly, selected, onSelect }: WeekStripProps) {
  const { t, language } = useCalendarWords(calendar, halls);
  const scroller = useRef<HTMLDivElement>(null);
  const pages = saaitOnly
    ? chunk(
        calendar.days.filter(({ saait }) => saait.length > 0),
        7,
      )
    : weeksOf(calendar.days);
  const selectedPage = pages.findIndex((page) => page.some((day) => day?.date === selected));

  // Only the week it opens on: a later choice is made on the week already in view.
  const openingPage = useRef(selectedPage);

  // `scroll-initial-target` opens the strip on the chosen week where the browser has it; this is
  // the same for the rest, once, before anyone has swiped.
  useEffect(() => {
    const element = scroller.current;
    const page = openingPage.current;

    if (element && element.scrollLeft === 0 && page > 0) {
      element.scrollLeft = page * element.clientWidth;
    }
  }, []);

  if (pages.length === 0) {
    return null;
  }

  return (
    <ToggleButtonGroup
      disallowEmptySelection
      aria-label={t('calendar.weekdays', {
        month: bsMonthTitle(calendar.year, calendar.month, language),
      })}
      className="block w-full"
      selectedKeys={[selected]}
      selectionMode="single"
      onSelectionChange={(keys) => {
        const [next] = keys;

        if (next !== undefined) {
          onSelect(String(next));
        }
      }}
    >
      <div
        ref={scroller}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
      >
        {pages.map((page, index) => (
          <div
            key={index}
            className={`grid w-full shrink-0 snap-start grid-cols-7 gap-1 ${index === selectedPage ? '[scroll-initial-target:nearest]' : ''}`}
          >
            {page.map((day, column) =>
              day ? (
                <StripDay
                  key={day.date}
                  day={day}
                  isToday={day.date === calendar.today}
                  label={t('calendar.fullness', fullnessOf(day))}
                  language={language}
                  saaitWord={t('calendar.saaitTag')}
                />
              ) : (
                <span key={`gap-${String(column)}`} />
              ),
            )}
          </div>
        ))}
      </div>
    </ToggleButtonGroup>
  );
}

function chunk<Item>(items: readonly Item[], size: number): (Item | null)[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) => {
    const page: (Item | null)[] = items.slice(index * size, index * size + size);

    while (page.length < size) {
      page.push(null);
    }

    return page;
  });
}

/** The toggle's own colours, set the way `Segmented` sets them: the chosen day is a solid fill. */
const DAY =
  'flex h-auto min-h-[4.5rem] w-full min-w-0 flex-col items-center justify-start gap-0.5 rounded-lg px-0 py-1.5 [--toggle-button-bg:transparent] [--toggle-button-bg-hover:var(--default)] [--toggle-button-bg-pressed:var(--default)] [--toggle-button-bg-selected:var(--foreground)] [--toggle-button-bg-selected-hover:var(--foreground)] [--toggle-button-bg-selected-pressed:var(--foreground)] [--toggle-button-fg:var(--foreground)] [--toggle-button-fg-selected:var(--background)]';

type StripDayProps = {
  day: CalendarDay;
  isToday: boolean;
  /** "3 of 9 taken", read after the day's own name. */
  label: string;
  language: 'en' | 'ne';
  saaitWord: string;
};

function StripDay({ day, isToday, label, language, saaitWord }: StripDayProps) {
  const { taken, total } = fullnessOf(day);
  const share = total > 0 ? Math.round((taken / total) * 100) : 0;
  const number = language === 'ne' ? inNepaliDigits(day.day) : String(day.day);

  return (
    <ToggleButton
      aria-label={`${weekdayName(weekdayOf(day.date), language)} ${number}${day.saait.length > 0 ? `, ${saaitWord}` : ''}, ${label}`}
      className={`group ${DAY} ${isToday ? 'ring-2 ring-accent ring-inset' : ''}`}
      id={day.date}
    >
      <span aria-hidden className="text-[0.6875rem] leading-none opacity-70">
        {weekdayName(weekdayOf(day.date), language)}
      </span>
      <span aria-hidden className="text-base leading-tight font-semibold tabular-nums">
        {number}
      </span>
      {day.saait.length > 0 ? (
        // On the chosen day's dark fill the soft tag turns solid, so it still reads.
        <SaaitTag className="px-0.5 text-[0.625rem] group-data-[selected=true]:bg-warning group-data-[selected=true]:text-warning-foreground">
          {saaitWord}
        </SaaitTag>
      ) : (
        <span aria-hidden className="h-[15px]" />
      )}
      <span
        aria-hidden
        className={`size-1 rounded-full bg-current ${hasFunction(day) ? '' : 'invisible'}`}
      />
      <span aria-hidden className="mt-0.5 h-1 w-3/5 overflow-hidden rounded-full bg-current/10">
        <span
          className="block h-full rounded-full bg-current/70"
          style={{ width: `${String(share)}%` }}
        />
      </span>
    </ToggleButton>
  );
}
