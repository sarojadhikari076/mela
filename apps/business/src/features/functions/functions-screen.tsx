import type { FunctionSheet, FunctionSheetDay } from '@mela/contracts';
import {
  dateInNepal,
  FUNCTION_RANGES,
  inNepaliDigits,
  timeOf,
  type FunctionRange,
} from '@mela/i18n';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListRow } from '@mela/native/ui/row';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useThemeColor } from 'heroui-native';
import type { ReactNode } from 'react';
import { RefreshControl } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { DayGroups } from '../../shared/day-groups';
import { BookingStatusChip } from '../../shared/status-chip';
import { TabScroll } from '../../shared/tab-scroll';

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
          <ErrorState isFramed onRetry={props.onRetry} retry={t('retry')} title={t('failed')} />
        ) : (
          <RowsSkeleton rows={4} />
        )
      ) : days.sheets.length === 0 ? (
        <EmptyState
          description={t('emptyHint')}
          icon="function"
          isFramed
          title={t(`empty.${range}`)}
        />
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
 * A function: the family, its times, hall, shift and occasion under it, and the plates at the end
 * in tabular figures, a dash until agreed. A hold carries its chip, as a confirmed one is usual.
 */
function FunctionLine({ sheet, onOpen }: FunctionLineProps) {
  const t = useTranslations('functions');
  const occasion = useTranslations('booking.occasion');
  const language = useLocale();
  const digits = (value: string) => (language === 'ne' ? inNepaliDigits(value) : value);
  const times = `${digits(timeOf(sheet.startMinute))}–${digits(timeOf(sheet.endMinute))}`;

  return (
    <ListRow
      leading={<IconTile name="function" />}
      onPress={() => {
        onOpen(sheet.bookingId);
      }}
      subtitle={`${times} · ${sheet.hallName} · ${sheet.shiftName} · ${occasion(sheet.occasion)}`}
      subtitleLines={2}
      title={sheet.familyName}
      trailing={sheet.status === 'HELD' ? <BookingStatusChip status="HELD" /> : undefined}
      value={sheet.plates === null ? '—' : digits(String(sheet.plates))}
      valueDetail={t('platesShort')}
    />
  );
}
