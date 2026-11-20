'use client';

import { Heading, Paragraph } from '@heroui/react';
import type { Calendar } from '@mela/contracts';
import { useIsCompactWindow } from '@mela/ui';
import { useState } from 'react';

import {
  calendarHref,
  hallsShown,
  MAX_HALL_ROWS,
  openingDay,
  saaitDayFor,
  type CalendarState,
  type CalendarView,
} from '../../../lib/venue-calendar';
import { useIsHydrated } from '../../../shared/use-is-hydrated';
import { SlotSheet } from '../slot-sheet';

import { CalendarToolbar } from './calendar-toolbar';
import { DaySheet } from './day-sheet';
import { DaySlots, type SlotAction } from './day-slots';
import { HallTimeline } from './hall-timeline';
import { MonthGrid } from './month-grid';
import { LEGEND_STATES, SlotMark } from './slot-mark';
import { useCalendarWords } from './use-calendar-words';
import { WeekStrip } from './week-strip';

export type VenueCalendarProps = {
  organizationId: string;
  calendar: Calendar;
  /** What the address asked for; the page remounts this for each month. */
  initial: CalendarState;
  canWrite: boolean;
};

/**
 * A venue's month (doc 22, P1d; rewritten in decision 820). From 600px it is a month grid, and from
 * 840 also a halls timeline; a day opens its Day sheet. On a phone it is a week strip over the day's
 * halls in words. Both shapes are in the page and the column's width shows one, so the first frame
 * is the right one (doc 04: decide the shape in CSS). The hall, the view, saait only and the chosen
 * day live in the address, written without a round trip; a month is one read.
 */
export function VenueCalendar({ organizationId, calendar, initial, canWrite }: VenueCalendarProps) {
  const [state, setState] = useState(initial);
  const [selected, setSelected] = useState(() => {
    const opening = openingDay(calendar, initial.day);

    return initial.saaitOnly && initial.day === null ? saaitDayFor(calendar, opening) : opening;
  });
  const [opened, setOpened] = useState<boolean | null>(null);
  const [action, setAction] = useState<SlotAction | null>(null);
  const isHydrated = useIsHydrated();
  const isCompact = useIsCompactWindow();
  const halls = hallsShown(calendar, state.hall);
  const day = calendar.days.find(({ date }) => date === selected);
  // A link with a day in it opens that day's sheet from 600px, until it is closed or another is
  // chosen; below 600 the day shows under the strip instead.
  const isDayOpen = opened ?? (isHydrated && !isCompact && initial.day !== null);

  function change(next: Partial<CalendarState>) {
    const merged = { ...state, ...next };

    setState(merged);
    window.history.replaceState(null, '', calendarHref(merged));
  }

  function choose(date: string, open: boolean) {
    setSelected(date);
    setOpened(open);
    change({ day: date });
  }

  /** Saait days only moves the strip's day onto a saait day, so its halls answer at once. */
  function changeFromToolbar(next: Partial<CalendarState>) {
    const day = next.saaitOnly === true ? saaitDayFor(calendar, selected) : selected;

    if (day === selected) {
      change(next);

      return;
    }

    setSelected(day);
    change({ ...next, day });
  }

  const shared = { calendar, halls, saaitOnly: state.saaitOnly, focusDay: selected };
  const onOpenDay = (date: string) => {
    choose(date, true);
  };
  const slotSheet = action && (
    <SlotSheet
      calendar={calendar}
      canWrite={canWrite}
      date={action.date}
      organizationId={organizationId}
      slot={action.slot}
      onClose={() => {
        setAction(null);
      }}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      <CalendarToolbar calendar={calendar} state={state} onChange={changeFromToolbar} />
      <Notices calendar={calendar} saaitOnly={state.saaitOnly} />
      <Legend calendar={calendar} halls={halls} view={state.view} />
      <div className="flex flex-col gap-4 @medium/page:hidden">
        <WeekStrip
          {...shared}
          selected={selected}
          onSelect={(date) => {
            choose(date, false);
          }}
        />
        {day && (
          <PhoneDay
            calendar={calendar}
            canWrite={canWrite}
            day={day}
            halls={halls}
            onAct={setAction}
          />
        )}
      </div>
      <div
        className={`hidden @medium/page:block ${state.view === 'halls' ? '@expanded/page:hidden' : ''}`}
      >
        <MonthGrid {...shared} onOpenDay={onOpenDay} />
      </div>
      {state.view === 'halls' && (
        <div className="hidden @expanded/page:block">
          <HallTimeline {...shared} onOpenDay={onOpenDay} />
        </div>
      )}
      {isDayOpen && day ? (
        <DaySheet
          calendar={calendar}
          canWrite={canWrite}
          day={day}
          halls={halls}
          onAct={setAction}
          onClose={() => {
            setOpened(false);
          }}
        >
          {slotSheet}
        </DaySheet>
      ) : (
        slotSheet
      )}
    </div>
  );
}

type PhoneDayProps = {
  calendar: Calendar;
  halls: Calendar['halls'];
  day: Calendar['days'][number];
  canWrite: boolean;
  onAct: (action: SlotAction) => void;
};

/** The chosen day under a phone's strip: its date, then its halls in words. */
function PhoneDay({ calendar, halls, day, canWrite, onAct }: PhoneDayProps) {
  const { dayTitle } = useCalendarWords(calendar, halls);

  return (
    <section aria-labelledby="calendar-day" className="flex flex-col gap-3">
      <Heading className="text-base font-semibold" id="calendar-day" level={2}>
        {dayTitle(day.date)}
      </Heading>
      <DaySlots calendar={calendar} canWrite={canWrite} day={day} halls={halls} onAct={onAct} />
    </section>
  );
}

type NoticesProps = { calendar: Calendar; saaitOnly: boolean };

/** A year whose saait days aren't entered, or a month with none when only those are shown. */
function Notices({ calendar, saaitOnly }: NoticesProps) {
  const { t } = useCalendarWords(calendar, calendar.halls);
  const hasSaait = calendar.days.some(({ saait }) => saait.length > 0);

  if (!calendar.saaitKnown) {
    return (
      <Paragraph
        className="rounded-lg bg-warning-soft px-3 py-2 text-warning-soft-foreground"
        size="sm"
      >
        {t('calendar.saaitUnknown', { year: calendar.year })}
      </Paragraph>
    );
  }

  return saaitOnly && !hasSaait ? (
    <Paragraph className="text-muted" size="sm">
      {t('calendar.noSaait')}
    </Paragraph>
  ) : null;
}

type LegendProps = { calendar: Calendar; halls: Calendar['halls']; view: CalendarView };

/**
 * What each mark means, from 600px where the marks are drawn; a phone's day list says it in
 * words. In the month view with a row a hall, it also says which square is which shift.
 */
function Legend({ calendar, halls, view }: LegendProps) {
  const { t, stateWord } = useCalendarWords(calendar, halls);
  const showsOrder = view === 'month' && halls.length > 1 && halls.length <= MAX_HALL_ROWS;

  return (
    <div className="hidden flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted @medium/page:flex">
      {LEGEND_STATES.map((state) => (
        <span key={state} className="flex items-center gap-1.5">
          <SlotMark state={state} />
          {stateWord(state)}
        </span>
      ))}
      {showsOrder && (
        <span className="@expanded/page:ms-auto">
          {t('calendar.shiftOrder', {
            shifts: calendar.shifts.map(({ name }) => name).join(' · '),
          })}
        </span>
      )}
    </div>
  );
}
