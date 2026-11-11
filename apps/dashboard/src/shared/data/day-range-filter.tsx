'use client';

import { Calendar, Xmark } from '@gravity-ui/icons';
import {
  Button,
  DateField,
  I18nProvider,
  Label,
  PopoverContent,
  PopoverDialog,
  PopoverRoot,
} from '@heroui/react';
import { parseDate } from '@internationalized/date';
import type { Language } from '@mela/contracts';
import { formatDayMonthIn } from '@mela/i18n';
import { useBrowserValue } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { useList } from './list-scope';

const DAY_MS = 24 * 60 * 60 * 1_000;

/** Both ends of a range, either of which can be cleared. */
type DayRangeArgs = { from: string | null; to: string | null };

/** Today where the person reading is, because that is whose "today" a preset means. */
function today(): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/** Works on the date alone, so a clock change can't skip or repeat a day. */
function minusDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00.000Z`) - days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * **A preset writes real dates, not a name.** "Last 7 days" saved as a name would mean a
 * different week to whoever opened the link, and a download taken from it would not match the
 * list it was started from. Written out, the address says exactly which orders it is about, and
 * the button still reads "Last 7 days" while the dates say so.
 */
const PRESETS = [
  { id: 'today', of: (day: string) => ({ from: day, to: day }) },
  { id: 'last7', of: (day: string) => ({ from: minusDays(day, 6), to: day }) },
  { id: 'last30', of: (day: string) => ({ from: minusDays(day, 29), to: day }) },
  { id: 'last90', of: (day: string) => ({ from: minusDays(day, 89), to: day }) },
  { id: 'thisYear', of: (day: string) => ({ from: `${day.slice(0, 4)}-01-01`, to: day }) },
] as const;

type ListWords = ReturnType<typeof useTranslations<'list'>>;

/** A range, the reader's today, which is null until the browser has said what it is, and words. */
type DescribeArgs = {
  from: string | null;
  to: string | null;
  day: string | null;
  language: Language;
  t: ListWords;
};

/** What the button says: the preset's name where one matches, the dates where none does. */
function describe({ from, to, day, language, t }: DescribeArgs, allLabel: string): string {
  const asDay = (date: string) =>
    formatDayMonthIn(`${date}T00:00:00.000Z`, { timeZone: 'UTC', language });

  if (!from && !to) {
    return allLabel;
  }

  const named =
    day === null
      ? undefined
      : PRESETS.find((preset) => {
          const range = preset.of(day);

          return range.from === from && range.to === to;
        });

  if (named) {
    return t(`presets.${named.id}`);
  }

  if (from && to) {
    return from === to ? asDay(from) : `${asDay(from)} – ${asDay(to)}`;
  }

  return from ? t('fromDay', { day: asDay(from) }) : t('untilDay', { day: asDay(to ?? '') });
}

export type DayFieldProps = {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
};

/**
 * A date on its own, typed in segments.
 *
 * No calendar: this sits inside a popover already, and a second overlay over the first is where
 * focus goes wrong. The presets are the quick path, and the segments are for the exact range an
 * organiser reconciling a weekend has in mind, which is faster to type than to find anyway.
 */
function DayField({ label, value, onChange }: DayFieldProps) {
  return (
    // The server has no browser locale, so this keeps both renders the same.
    <I18nProvider locale="en-GB">
      <DateField
        className="w-full min-w-0"
        granularity="day"
        value={value ? parseDate(value) : null}
        onChange={(next) => {
          onChange(next?.toString() ?? null);
        }}
      >
        <Label>{label}</Label>
        <DateField.Group fullWidth className="min-w-0">
          {/* The segments scroll inside their own box rather than widening the field. */}
          <DateField.Input className="min-w-0 overflow-x-auto">
            {(segment) => <DateField.Segment segment={segment} />}
          </DateField.Input>
        </DateField.Group>
      </DateField>
    </I18nProvider>
  );
}

export type DayRangeFilterProps = {
  label: string;
  allLabel: string;
  fromParam: string;
  toParam: string;
  /** Full width inside the filters sheet, its own width in the toolbar row. */
  className?: string;
};

/** A range of calendar days, as one control: the usual spans, and the exact one. */
export function DayRangeFilter({
  label,
  allLabel,
  fromParam,
  toParam,
  className = '',
}: DayRangeFilterProps) {
  const t = useTranslations('list');
  const language = useLocale();
  const { params, change } = useList();
  const [isOpen, setIsOpen] = useState(false);
  const from = params.get(fromParam);
  const to = params.get(toParam);
  const isSet = Boolean(from ?? to);
  /*
   * Read in the browser only. The server is in another timezone, so naming a preset there would
   * disagree with the browser for the hours either side of midnight; until then, the dates.
   */
  const day = useBrowserValue(today, null);
  const shown = describe({ from, to, day, language, t }, allLabel);

  function set(next: DayRangeArgs) {
    change({ [fromParam]: next.from, [toParam]: next.to });
  }

  return (
    <PopoverRoot isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button
        aria-label={`${label}: ${shown}`}
        className={`justify-between gap-2 ${className}`}
        // The same weight as the selects beside it, set or not: the label already says which
        // range is on, exactly as "All statuses" does, and a filled button in a row of outlined
        // ones reads as the page's main action rather than as a filter.
        variant="secondary"
      >
        <Calendar aria-hidden />
        <span className="truncate">{shown}</span>
      </Button>
      <PopoverContent className="w-80 max-w-[calc(100vw-2rem)]" placement="bottom start">
        <PopoverDialog aria-label={label} className="flex flex-col gap-3 p-3">
          <div className="grid grid-cols-2 gap-1.5">
            {PRESETS.map((preset) => (
              <Button
                key={preset.id}
                size="sm"
                variant="ghost"
                onPress={() => {
                  set(preset.of(today()));
                  setIsOpen(false);
                }}
              >
                {t(`presets.${preset.id}`)}
              </Button>
            ))}
            <Button
              isDisabled={!isSet}
              size="sm"
              variant="ghost"
              onPress={() => {
                set({ from: null, to: null });
                setIsOpen(false);
              }}
            >
              <Xmark aria-hidden />
              {allLabel}
            </Button>
          </div>
          {/*
            One row, like the presets above it. From and To are a pair and read as a range when
            they sit side by side; stacked, they read as two unrelated fields that happen to share
            a panel. A segmented `dd / mm / yyyy` needs about 130px, so the popover is wide
            enough to give each of them that and no wider.
          */}
          <div className="grid grid-cols-2 gap-2 border-t border-separator pt-3">
            <DayField
              label={t('from')}
              value={from}
              onChange={(value) => {
                change({ [fromParam]: value });
              }}
            />
            <DayField
              label={t('to')}
              value={to}
              onChange={(value) => {
                change({ [toParam]: value });
              }}
            />
          </div>
        </PopoverDialog>
      </PopoverContent>
    </PopoverRoot>
  );
}
