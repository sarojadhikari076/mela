'use client';

import { ChevronLeft, ChevronRight } from '@gravity-ui/icons';
import { buttonVariants, Chip, Heading, Label, Paragraph, Switch } from '@heroui/react';
import { languageOf, type Calendar, type CalendarDay, type CalendarSlot } from '@mela/contracts';
import { inNepaliDigits } from '@mela/i18n';
import type { Route } from 'next';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { adDay, bsDate, bsMonthTitle, stepMonth } from '../../lib/booking-format';
import { AppLink } from '../../shared/app-link';

import { SlotSheet } from './slot-sheet';
import { SLOT_STYLES, SLOT_WORDS } from './slot-styles';

export type CalendarMonthProps = {
  organizationId: string;
  calendar: Calendar;
  canWrite: boolean;
};

type Open = { date: string; slot: CalendarSlot };

const monthHref = (year: number, month: number) =>
  `/venue/calendar?year=${String(year)}&month=${String(month)}` as Route;

/**
 * A venue's Bikram Sambat month, phone first (doc 22, P1d): one card a day, saait days marked, and
 * under each a hall × shift grid that says in words whether each is free. "Is Mangsir 25 evening
 * free?" is the month, the day and one glance; "saait days only" leaves just the dates that sell.
 * It opens on today when today is in the month.
 */
export function CalendarMonth({ organizationId, calendar, canWrite }: CalendarMonthProps) {
  const t = useTranslations('bookings');
  const language = languageOf(useLocale());
  const [saaitOnly, setSaaitOnly] = useState(false);
  const [open, setOpen] = useState<Open | null>(null);
  const { year, month, today } = calendar;
  const previous = stepMonth(year, month, -1);
  const next = stepMonth(year, month, 1);
  const days = saaitOnly ? calendar.days.filter(({ saait }) => saait.length > 0) : calendar.days;
  const hasToday = calendar.days.some(({ date }) => date === today);

  useEffect(() => {
    if (hasToday) {
      document.getElementById(`day-${today}`)?.scrollIntoView({ block: 'start' });
    }
  }, [hasToday, today]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <AppLink
          aria-label={t('calendar.previous')}
          className={buttonVariants({ variant: 'secondary', isIconOnly: true })}
          href={monthHref(previous.year, previous.month)}
        >
          <ChevronLeft aria-hidden />
        </AppLink>
        <Heading className="min-w-36 grow text-center sm:grow-0" level={2}>
          {bsMonthTitle(year, month, language)}
        </Heading>
        <AppLink
          aria-label={t('calendar.next')}
          className={buttonVariants({ variant: 'secondary', isIconOnly: true })}
          href={monthHref(next.year, next.month)}
        >
          <ChevronRight aria-hidden />
        </AppLink>
        <AppLink
          className="text-sm text-accent underline-offset-2 hover:underline"
          href="/venue/calendar"
        >
          {t('calendar.today')}
        </AppLink>
        <Switch className="ms-auto" isSelected={saaitOnly} onChange={setSaaitOnly}>
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Label>{t('calendar.saaitOnly')}</Label>
          </Switch.Content>
        </Switch>
      </div>
      {!calendar.saaitKnown && (
        <Paragraph
          className="rounded-xl bg-warning-soft px-3 py-2 text-warning-soft-foreground"
          size="sm"
        >
          {t('calendar.saaitUnknown', { year })}
        </Paragraph>
      )}
      {saaitOnly && days.length === 0 && calendar.saaitKnown && (
        <Paragraph className="text-muted" size="sm">
          {t('calendar.noSaait')}
        </Paragraph>
      )}
      <ol aria-label={bsMonthTitle(year, month, language)} className="flex flex-col gap-3">
        {days.map((day) => (
          <DayCard
            key={day.date}
            calendar={calendar}
            day={day}
            onOpen={(slot) => {
              setOpen({ date: day.date, slot });
            }}
          />
        ))}
      </ol>
      {open && (
        <SlotSheet
          calendar={calendar}
          canWrite={canWrite}
          date={open.date}
          organizationId={organizationId}
          slot={open.slot}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
    </div>
  );
}

type DayCardProps = {
  calendar: Calendar;
  day: CalendarDay;
  onOpen: (slot: CalendarSlot) => void;
};

function DayCard({ calendar, day, onOpen }: DayCardProps) {
  const t = useTranslations('bookings');
  const language = languageOf(useLocale());
  const isToday = day.date === calendar.today;
  const isPast = day.date < calendar.today;
  const columns = {
    gridTemplateColumns: `minmax(4.5rem, 7rem) repeat(${String(calendar.shifts.length)}, minmax(0, 1fr))`,
  };
  const slotOf = (hallId: string, shiftId: string) =>
    day.slots.find((slot) => slot.hallId === hallId && slot.shiftId === shiftId);

  return (
    <li
      className={`scroll-mt-20 rounded-2xl border bg-surface p-3 ${isToday ? 'border-accent' : 'border-separator'} ${isPast ? 'opacity-60' : ''}`}
      id={`day-${day.date}`}
    >
      <div className="mb-2 flex items-baseline gap-3">
        <span
          className={`text-2xl font-semibold tabular-nums ${day.saait.length > 0 ? 'text-accent' : ''}`}
        >
          {language === 'ne' ? inNepaliDigits(day.day) : day.day}
        </span>
        <span className="text-sm text-muted">{adDay(day.date, language)}</span>
        {isToday && (
          <Chip size="sm" variant="soft">
            {t('calendar.todayMark')}
          </Chip>
        )}
        <span className="ms-auto flex flex-wrap justify-end gap-1">
          {day.saait.map((kind) => (
            <Chip key={kind} color="accent" size="sm" variant="soft">
              {t(`saait.${kind}`)}
            </Chip>
          ))}
        </span>
      </div>
      <div className="grid gap-1 text-xs" style={columns}>
        <span />
        {calendar.shifts.map((shift) => (
          <span key={shift.id} className="px-1 text-center leading-tight text-muted">
            {shift.name}
          </span>
        ))}
        {calendar.halls.map((hall) => (
          <HallRow
            key={hall.id}
            name={hall.name}
            slots={calendar.shifts.map((shift) => slotOf(hall.id, shift.id))}
            shiftNames={calendar.shifts.map(({ name }) => name)}
            onOpen={onOpen}
            words={(state) => t(`calendar.${SLOT_WORDS[state]}`)}
            waitingWord={(count) => t('calendar.waiting', { count })}
            labelOf={(shift, state) =>
              t('calendar.slotLabel', {
                day: bsDate(day.date, language),
                hall: hall.name,
                shift,
                state,
              })
            }
          />
        ))}
      </div>
    </li>
  );
}

type HallRowProps = {
  name: string;
  slots: (CalendarSlot | undefined)[];
  shiftNames: string[];
  words: (state: CalendarSlot['state']) => string;
  waitingWord: (count: number) => string;
  labelOf: (shift: string, state: string) => string;
  onOpen: (slot: CalendarSlot) => void;
};

function HallRow({ name, slots, shiftNames, words, waitingWord, labelOf, onOpen }: HallRowProps) {
  return (
    <>
      <span className="truncate self-center pe-1 font-medium">{name}</span>
      {slots.map((slot, index) =>
        slot ? (
          <button
            key={slot.shiftId}
            aria-label={labelOf(shiftNames[index] ?? '', words(slot.state))}
            className={`flex min-h-11 flex-col items-center justify-center rounded-lg px-1 py-1 leading-tight transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-focus ${SLOT_STYLES[slot.state]}`}
            type="button"
            onClick={() => {
              onOpen(slot);
            }}
          >
            <span className="font-medium">{words(slot.state)}</span>
            {slot.familyName && slot.state !== 'BLOCKED' && (
              <span className="w-full truncate text-[0.6875rem] opacity-80">{slot.familyName}</span>
            )}
            {slot.waiting > 0 && (
              <span className="text-[0.6875rem] opacity-80">{waitingWord(slot.waiting)}</span>
            )}
          </button>
        ) : (
          <span key={index} />
        ),
      )}
    </>
  );
}
