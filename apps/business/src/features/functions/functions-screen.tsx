import type { FunctionSheet, FunctionSheetDay } from '@mela/contracts';
import {
  dateInNepal,
  FUNCTION_RANGES,
  inNepaliDigits,
  timeOf,
  type FunctionRange,
} from '@mela/i18n';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { ListRow } from '@mela/native/ui/row';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { TabScroll } from '@mela/native/ui/tab-scroll';
import { TimeTile } from '@mela/native/ui/time-tile';
import { useThemeColor } from 'heroui-native';
import type { ReactNode } from 'react';
import { RefreshControl } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { DayGroups } from '../../shared/day-groups';

type FunctionsScreenProps = {
  header: ReactNode;
  notices?: ReactNode;
  range: FunctionRange;
  /** Undefined while read. */
  days: FunctionSheetDay | undefined;
  failed: boolean;
  isRefreshing: boolean;
  onRange: (range: FunctionRange) => void;
  onRefresh: () => void;
  onRetry: () => void;
  onOpen: (bookingId: string) => void;
};

/**
 * The functions to come (doc 22, P1h; decisions 826, 1000 and 1015): this week, the next or this
 * BS month, a heading a day, each function a row the floor plans from, the plates at the end where
 * the kitchen looks. A row opens its sheet. Everyone who works a function reads it.
 */
export function FunctionsScreen(props: FunctionsScreenProps) {
  const { header, notices, range, days, isRefreshing, onRange, onRefresh, onOpen } = props;
  const t = useTranslations('functions');
  const accent = useThemeColor('accent');

  return (
    <TabScroll
      refreshControl={
        <RefreshControl
          colors={[accent]}
          onRefresh={onRefresh}
          refreshing={isRefreshing}
          tintColor={accent}
        />
      }
    >
      {header}
      {notices}
      <Choice
        label={t('rangeLabel')}
        onChange={onRange}
        options={FUNCTION_RANGES.map((each) => ({ value: each, label: t(`range.${each}`) }))}
        value={range}
      />
      {days === undefined ? (
        props.failed ? (
          <ErrorState onRetry={props.onRetry} retry={t('retry')} title={t('failed')} />
        ) : (
          <RowsSkeleton rows={4} />
        )
      ) : days.sheets.length === 0 ? (
        <EmptyState description={t('emptyHint')} icon="function" title={t(`empty.${range}`)} />
      ) : (
        <DayGroups
          dateOf={({ date }) => date}
          items={days.sheets}
          render={(sheet) => <FunctionLine key={sheet.bookingId} onOpen={onOpen} sheet={sheet} />}
          today={dateInNepal(new Date())}
        />
      )}
    </TabScroll>
  );
}

type FunctionLineProps = { sheet: FunctionSheet; onOpen: (bookingId: string) => void };

/**
 * A function as a calendar's agenda lists it (decision 1015): its hours leading, the family, then
 * the hall and occasion under it, a hold saying so first in amber, and the plates at the end in
 * tabular figures where the kitchen looks, a dash until agreed. The shift is in the hours.
 */
function FunctionLine({ sheet, onOpen }: FunctionLineProps) {
  const t = useTranslations('functions');
  const status = useTranslations('booking.status');
  const occasion = useTranslations('booking.occasion');
  const language = useLocale();
  const digits = (value: string) => (language === 'ne' ? inNepaliDigits(value) : value);
  const isHeld = sheet.status === 'HELD';

  return (
    <ListRow
      leading={
        <TimeTile end={digits(timeOf(sheet.endMinute))} start={digits(timeOf(sheet.startMinute))} />
      }
      onPress={() => {
        onOpen(sheet.bookingId);
      }}
      subtitle={[isHeld ? status('HELD') : '', sheet.hallName, occasion(sheet.occasion)]
        .filter((part) => part !== '')
        .join(' · ')}
      subtitleTone={isHeld ? 'warning' : 'muted'}
      title={sheet.familyName}
      value={sheet.plates === null ? '—' : digits(String(sheet.plates))}
      valueDetail={t('platesShort')}
    />
  );
}
