import type { FunctionSheet, FunctionSheetDay } from '@mela/contracts';
import {
  adDay,
  bsDate,
  FUNCTION_RANGES,
  inNepaliDigits,
  timeOf,
  type FunctionRange,
} from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button, Card, Separator, Spinner, Tabs } from 'heroui-native';
import { Fragment, type ReactNode } from 'react';
import { Pressable, RefreshControl, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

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
 * The functions to come (doc 22, P1h; decision 826; decision 1000): this week, the next or this BS
 * month, a heading a day, each function a line the floor plans from, the plates on the right where
 * the kitchen looks. A line opens its sheet. Everyone who works a function reads it.
 */
export function FunctionsScreen(props: FunctionsScreenProps) {
  const { header, notices, range, days, isRefreshing, onRange, onRefresh, onOpen } = props;
  const t = useTranslations('functions');

  return (
    <TabScroll refreshControl={<RefreshControl onRefresh={onRefresh} refreshing={isRefreshing} />}>
      {header}
      {notices}
      <Tabs
        onValueChange={(next) => {
          onRange(FUNCTION_RANGES.find((each) => each === next) ?? 'week');
        }}
        value={range}
        variant="secondary"
      >
        <Tabs.List>
          <Tabs.Indicator />
          {FUNCTION_RANGES.map((each) => (
            <Tabs.Trigger key={each} value={each}>
              <Tabs.Label>{t(`range.${each}`)}</Tabs.Label>
            </Tabs.Trigger>
          ))}
        </Tabs.List>
      </Tabs>
      {days === undefined ? (
        <Loading {...props} />
      ) : days.sheets.length === 0 ? (
        <View className="gap-1 py-8">
          <Text className="text-center text-base font-semibold text-foreground">
            {t(`empty.${range}`)}
          </Text>
          <Text className="text-center text-sm text-muted">{t('emptyHint')}</Text>
        </View>
      ) : (
        <FunctionDays onOpen={onOpen} sheets={days.sheets} />
      )}
    </TabScroll>
  );
}

type FunctionDaysProps = { sheets: readonly FunctionSheet[]; onOpen: (bookingId: string) => void };

/** The functions under a heading a day, in the order the API gives them. */
export function FunctionDays({ sheets, onOpen }: FunctionDaysProps) {
  const language = useLocale();
  const dates = [...new Set(sheets.map(({ date }) => date))];

  return dates.map((date) => (
    <View key={date} className="gap-2">
      <Text accessibilityRole="header" className="text-sm font-semibold text-muted">
        {`${bsDate(date, language)} · ${adDay(date, language)}`}
      </Text>
      <Card className="py-1">
        <Card.Body>
          {sheets
            .filter((sheet) => sheet.date === date)
            .map((sheet, index) => (
              <Fragment key={sheet.bookingId}>
                {index > 0 && <Separator />}
                <FunctionLine onOpen={onOpen} sheet={sheet} />
              </Fragment>
            ))}
        </Card.Body>
      </Card>
    </View>
  ));
}

type FunctionLineProps = { sheet: FunctionSheet; onOpen: (bookingId: string) => void };

function FunctionLine({ sheet, onOpen }: FunctionLineProps) {
  const t = useTranslations('functions');
  const occasion = useTranslations('booking.occasion');
  const language = useLocale();
  const digits = (value: string) => (language === 'ne' ? inNepaliDigits(value) : value);
  const times = `${digits(timeOf(sheet.startMinute))}–${digits(timeOf(sheet.endMinute))}`;

  return (
    <Pressable
      accessibilityRole="button"
      className="min-h-16 flex-row items-center gap-3 py-2.5 active:opacity-70"
      onPress={() => {
        onOpen(sheet.bookingId);
      }}
    >
      <View className="flex-1 gap-0.5">
        <View className="flex-row flex-wrap items-center gap-2">
          <Text className="shrink text-base font-semibold text-foreground" numberOfLines={1}>
            {sheet.familyName}
          </Text>
          {sheet.status === 'HELD' && <BookingStatusChip status="HELD" />}
        </View>
        <Text className="text-sm text-muted" numberOfLines={2}>
          {`${times} · ${sheet.hallName} · ${sheet.shiftName} · ${occasion(sheet.occasion)}`}
        </Text>
      </View>
      <View className="items-end">
        <Text className="text-lg font-semibold tabular-nums text-foreground">
          {sheet.plates === null ? '—' : digits(String(sheet.plates))}
        </Text>
        <Text className="text-xs text-muted">{t('platesShort')}</Text>
      </View>
    </Pressable>
  );
}

function Loading({ failed, onRetry }: Pick<FunctionsScreenProps, 'failed' | 'onRetry'>) {
  const t = useTranslations('functions');

  return failed ? (
    <View className="items-start gap-3">
      <Text className="text-base text-foreground">{t('failed')}</Text>
      <Button onPress={onRetry} variant="secondary">
        {t('retry')}
      </Button>
    </View>
  ) : (
    <Spinner className="mt-12 self-center" />
  );
}
