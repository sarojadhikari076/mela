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
import type { RowAction, RowMenu, RowSwipes } from '@mela/native/ui/row-actions';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { TabScroll } from '@mela/native/ui/tab-scroll';
import { TimeTile } from '@mela/native/ui/time-tile';
import { useThemeColor } from 'heroui-native';
import type { ReactNode } from 'react';
import { RefreshControl } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { DayGroups } from '../../shared/day-groups';

export type FunctionsScreenProps = {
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
  /** Dials the family, from a swipe across their function or its menu. */
  onCall?: (phone: string) => void;
  /** Opens the booking itself, for a role that reads bookings. */
  onOpenBooking?: (bookingId: string) => void;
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
          render={(sheet) => (
            <FunctionLine
              key={sheet.bookingId}
              onCall={props.onCall}
              onOpen={onOpen}
              onOpenBooking={props.onOpenBooking}
              sheet={sheet}
            />
          )}
          today={dateInNepal(new Date())}
        />
      )}
    </TabScroll>
  );
}

type FunctionLineProps = Pick<FunctionsScreenProps, 'onCall' | 'onOpenBooking'> & {
  sheet: FunctionSheet;
  onOpen: (bookingId: string) => void;
};

/**
 * What a function's line offers beyond opening its sheet (decision 1082), as the sheet's own page
 * does: a swipe from the start calls the family, since the tab is a root page, and a long press
 * lists the sheet, the booking and the call. The kitchen's roles get no number, so no call.
 */
function useLineActions({ sheet, onOpen, onCall, onOpenBooking }: FunctionLineProps) {
  const t = useTranslations('functions');
  const cancel = useTranslations('slot');
  const { familyPhone } = sheet;
  const open: RowAction = {
    label: t('row.open'),
    icon: 'chevronRight',
    onPress: () => {
      onOpen(sheet.bookingId);
    },
  };
  const booking: RowAction | undefined = onOpenBooking && {
    label: t('booking'),
    icon: 'calendar',
    onPress: () => {
      onOpenBooking(sheet.bookingId);
    },
  };
  const call: RowAction | undefined =
    onCall && familyPhone !== null
      ? {
          label: t('callShort'),
          icon: 'call',
          tone: 'success',
          onPress: () => {
            onCall(familyPhone);
          },
        }
      : undefined;
  const swipes: RowSwipes = { leading: call };
  const menu: RowMenu = {
    title: sheet.familyName,
    cancel: cancel('cancel'),
    actions: [open, booking, call].filter((action) => action !== undefined),
  };

  return { swipes, menu };
}

/**
 * A function as a calendar's agenda lists it (decision 1015): its hours leading, the family, then
 * the hall and occasion under it, a hold saying so first in amber, and the plates at the end in
 * tabular figures where the kitchen looks, a dash until agreed. The shift is in the hours.
 */
function FunctionLine(props: FunctionLineProps) {
  const { sheet, onOpen } = props;
  const { swipes, menu } = useLineActions(props);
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
      menu={menu}
      onPress={() => {
        onOpen(sheet.bookingId);
      }}
      subtitle={[isHeld ? status('HELD') : '', sheet.hallName, occasion(sheet.occasion)]
        .filter((part) => part !== '')
        .join(' · ')}
      subtitleTone={isHeld ? 'warning' : 'muted'}
      swipes={swipes}
      title={sheet.familyName}
      value={sheet.plates === null ? '—' : digits(String(sheet.plates))}
      valueDetail={t('platesShort')}
    />
  );
}
