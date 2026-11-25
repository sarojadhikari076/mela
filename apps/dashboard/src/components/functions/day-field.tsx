'use client';

import {
  Calendar,
  DateField,
  DatePicker,
  Description,
  Header,
  I18nProvider,
  Label,
  ListBox,
  Select,
  Separator,
} from '@heroui/react';
import { parseDate } from '@internationalized/date';
import { attempt, occasionsControllerFindSaait } from '@mela/api-client';
import { saaitFinderSchema, type OccasionKind } from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';

import { useFunctionWords } from './function-words';

const OPEN = 'open';
const OTHER = 'other';
/** How far ahead the saait days are offered: a family books its day months before. */
const AHEAD_DAYS = 240;
const DAY_MS = 86_400_000;
const MOST_SAAIT_SHOWN = 24;

/** The kind's saait days still to come, or none while they load or for a kind with none. */
function useSaaitDays(kind: OccasionKind | null): string[] {
  const [days, setDays] = useState<{ kind: OccasionKind; dates: string[] } | null>(null);

  useEffect(() => {
    if (kind === null) {
      return;
    }

    let isCurrent = true;
    const now = Date.now();
    const query = {
      kind,
      from: dateInNepal(new Date(now)),
      to: dateInNepal(new Date(now + AHEAD_DAYS * DAY_MS)),
    };

    void attempt(() => occasionsControllerFindSaait({ client: browserApi, query })).then(
      (result) => {
        if (isCurrent && result.ok) {
          setDays({ kind, dates: saaitFinderSchema.parse(result.data).dates });
        }
      },
    );

    return () => {
      isCurrent = false;
    };
  }, [kind]);

  return days?.kind === kind ? days.dates.slice(0, MOST_SAAIT_SHOWN) : [];
}

export type DayFieldProps = {
  kind: OccasionKind | null;
  /** `YYYY-MM-DD`, or null while it isn't fixed. */
  value: string | null;
  onChange: (value: string | null) => void;
};

/**
 * The function's day (doc 24): picked from the kind's saait days, as families pick it, or any other
 * day, or left open. Each day is said in Bikram Sambat first, with its AD day beside it.
 */
export function DayField({ kind, value, onChange }: DayFieldProps) {
  const t = useTranslations('functions.form');
  const words = useFunctionWords();
  const saait = useSaaitDays(kind);
  const [isOther, setOther] = useState(false);
  const isSaait = value !== null && saait.includes(value) && !isOther;
  const selected = value === null && !isOther ? OPEN : isSaait ? value : OTHER;

  return (
    <div className="flex flex-col gap-3">
      <Select
        fullWidth
        value={selected}
        onChange={(key) => {
          setOther(key === OTHER);

          if (key === OPEN) {
            onChange(null);
          } else if (typeof key === 'string' && key !== OTHER) {
            onChange(key);
          }
        }}
      >
        <Label>{t('day')}</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            <ListBox.Item id={OPEN} textValue={t('dayOpen')}>
              {t('dayOpen')}
              <ListBox.ItemIndicator />
            </ListBox.Item>
            {saait.length > 0 && (
              <ListBox.Section>
                <Header>{t('saaitDays')}</Header>
                {saait.map((date) => (
                  <ListBox.Item key={date} id={date} textValue={words.bsDay(date)}>
                    <Label>{words.bsDay(date)}</Label>
                    <Description>{words.adDay(date)}</Description>
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox.Section>
            )}
            <Separator />
            <ListBox.Item id={OTHER} textValue={t('dayOther')}>
              {t('dayOther')}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          </ListBox>
        </Select.Popover>
      </Select>
      {selected === OTHER && <DayPicker label={t('pickDay')} value={value} onChange={onChange} />}
    </div>
  );
}

export type DayPickerProps = {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  /** Days still to come only, for a plan; a payment's day is usually past. */
  isFromToday?: boolean;
};

/** Any day from today, chosen from a calendar, with the Bikram Sambat day it is said under it. */
export function DayPicker({ label, value, onChange, isFromToday = true }: DayPickerProps) {
  const words = useFunctionWords();
  const today = dateInNepal(new Date());

  return (
    // The server has no browser locale, so this keeps both renders the same.
    <I18nProvider locale="en-GB">
      <DatePicker
        className="w-full"
        granularity="day"
        minValue={isFromToday ? parseDate(today) : undefined}
        value={value === null ? null : parseDate(value)}
        onChange={(chosen) => {
          onChange(chosen?.toString() ?? null);
        }}
      >
        <Label>{label}</Label>
        <DateField.Group fullWidth>
          <DateField.Input className="min-w-0 overflow-x-auto">
            {(segment) => <DateField.Segment segment={segment} />}
          </DateField.Input>
          <DateField.Suffix className="shrink-0">
            <DatePicker.Trigger>
              <DatePicker.TriggerIndicator />
            </DatePicker.Trigger>
          </DateField.Suffix>
        </DateField.Group>
        {value !== null && <Description>{words.bsDay(value)}</Description>}
        <DatePicker.Popover>
          <Calendar aria-label={label}>
            <Calendar.Header>
              <Calendar.YearPickerTrigger>
                <Calendar.YearPickerTriggerHeading />
                <Calendar.YearPickerTriggerIndicator />
              </Calendar.YearPickerTrigger>
              <Calendar.NavButton slot="previous" />
              <Calendar.NavButton slot="next" />
            </Calendar.Header>
            <Calendar.Grid>
              <Calendar.GridHeader>
                {(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
              </Calendar.GridHeader>
              <Calendar.GridBody>{(date) => <Calendar.Cell date={date} />}</Calendar.GridBody>
            </Calendar.Grid>
          </Calendar>
        </DatePicker.Popover>
      </DatePicker>
    </I18nProvider>
  );
}
