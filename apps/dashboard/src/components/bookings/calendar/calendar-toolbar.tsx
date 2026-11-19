'use client';

import { ChevronLeft, ChevronRight } from '@gravity-ui/icons';
import { buttonVariants, Heading, Label, ListBox, Select, Switch } from '@heroui/react';
import type { Calendar } from '@mela/contracts';
import { Segmented } from '@mela/ui';

import { adMonthSpan, bsMonthTitle, stepMonth } from '../../../lib/booking-format';
import { calendarHref, type CalendarState } from '../../../lib/venue-calendar';
import { AppLink } from '../../../shared/app-link';

import { useCalendarWords } from './use-calendar-words';

export type CalendarToolbarProps = {
  calendar: Calendar;
  state: CalendarState;
  onChange: (next: Partial<CalendarState>) => void;
};

const ALL_HALLS = 'all';

/**
 * The month and the way about it, then what to show: one hall or all, saait days only, and from
 * 840 the view. One row on a laptop; on a phone the month first, the filters under it.
 */
export function CalendarToolbar({ calendar, state, onChange }: CalendarToolbarProps) {
  const { t, language } = useCalendarWords(calendar, calendar.halls);
  const kept = { hall: state.hall, view: state.view, saaitOnly: state.saaitOnly };
  const first = calendar.days[0]?.date ?? calendar.today;
  const last = calendar.days.at(-1)?.date ?? first;
  const nav = buttonVariants({ variant: 'secondary', isIconOnly: true });

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <div className="flex min-w-0 grow items-center gap-x-3 @expanded/page:grow-0">
        <Heading
          className="font-display text-2xl font-semibold tracking-tight whitespace-nowrap"
          level={1}
        >
          {bsMonthTitle(calendar.year, calendar.month, language)}
        </Heading>
        <span className="hidden text-sm whitespace-nowrap text-muted @medium/page:inline">
          {adMonthSpan(first, last, language)}
        </span>
        <span className="ms-auto flex shrink-0 items-center gap-1.5 @expanded/page:ms-2">
          <AppLink
            aria-label={t('calendar.previous')}
            className={nav}
            href={calendarHref({ ...kept, ...stepMonth(calendar.year, calendar.month, -1) })}
          >
            <ChevronLeft aria-hidden />
          </AppLink>
          <AppLink
            aria-label={t('calendar.next')}
            className={nav}
            href={calendarHref({ ...kept, ...stepMonth(calendar.year, calendar.month, 1) })}
          >
            <ChevronRight aria-hidden />
          </AppLink>
          <AppLink className={buttonVariants({ variant: 'secondary' })} href={calendarHref(kept)}>
            {t('calendar.today')}
          </AppLink>
        </span>
      </div>
      <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 @expanded/page:ms-auto @expanded/page:w-auto">
        {calendar.halls.length > 1 && (
          <HallSelect
            calendar={calendar}
            hall={state.hall}
            onChange={(hall) => {
              onChange({ hall });
            }}
          />
        )}
        <Switch
          className="ms-auto @expanded/page:ms-0"
          isSelected={state.saaitOnly}
          onChange={(saaitOnly) => {
            onChange({ saaitOnly });
          }}
        >
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Label>{t('calendar.saaitOnly')}</Label>
          </Switch.Content>
        </Switch>
        <div className="hidden @expanded/page:block">
          <Segmented
            label={t('calendar.view')}
            options={[
              { id: 'month', label: t('calendar.viewMonth') },
              { id: 'halls', label: t('calendar.viewHalls') },
            ]}
            size="md"
            value={state.view}
            onChange={(view) => {
              onChange({ view: view === 'halls' ? 'halls' : 'month' });
            }}
          />
        </div>
      </div>
    </div>
  );
}

type HallSelectProps = {
  calendar: Calendar;
  hall: string | null;
  onChange: (hall: string | null) => void;
};

/** Every hall, or one; a hall since archived reads as every hall. */
function HallSelect({ calendar, hall, onChange }: HallSelectProps) {
  const { t } = useCalendarWords(calendar, calendar.halls);
  const value = calendar.halls.some(({ id }) => id === hall) ? (hall ?? ALL_HALLS) : ALL_HALLS;

  return (
    <Select
      aria-label={t('calendar.hall')}
      className="w-auto max-w-48 min-w-36"
      value={value}
      onChange={(next) => {
        onChange(next === ALL_HALLS ? null : String(next));
      }}
    >
      <Select.Trigger>
        <Select.Value className="truncate" />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {[{ id: ALL_HALLS, name: t('calendar.allHalls') }, ...calendar.halls].map((option) => (
            <ListBox.Item key={option.id} id={option.id} textValue={option.name}>
              {option.name}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
