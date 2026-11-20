import type { BookingSummary, ForwardBook } from '@mela/contracts';
import { adDay, bsDate } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Card, Separator } from 'heroui-native';
import { Fragment } from 'react';
import { Pressable, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import type { Names } from '../../shared/slot-text';
import { BookingStatusChip } from '../../shared/status-chip';

type WeekFunctionsProps = {
  book: ForwardBook;
  names: Names;
  onOpenBooking: (bookingId: string) => void;
};

/** The functions from today to the week's end, a day at a time, as the forward book orders them. */
export function WeekFunctions({ book, names, onOpenBooking }: WeekFunctionsProps) {
  const t = useTranslations('today');
  const language = useLocale();
  const days = new Map<string, BookingSummary[]>();

  for (const booking of book.functions) {
    const date = booking.slot?.date;

    if (date !== undefined) {
      days.set(date, [...(days.get(date) ?? []), booking]);
    }
  }

  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
        {t('week.title')}
      </Text>
      {days.size === 0 ? (
        <Card>
          <Card.Body>
            <Text className="text-sm text-muted">{t('week.empty')}</Text>
          </Card.Body>
        </Card>
      ) : (
        [...days].map(([date, bookings]) => (
          <View key={date} className="gap-2">
            <Text className="text-sm font-medium text-muted">
              {`${bsDate(date, language)} · ${adDay(date, language)}`}
            </Text>
            <Card className="py-1">
              <Card.Body>
                {bookings.map((booking, index) => (
                  <Fragment key={booking.id}>
                    {index > 0 && <Separator />}
                    <FunctionLine booking={booking} names={names} onOpen={onOpenBooking} />
                  </Fragment>
                ))}
              </Card.Body>
            </Card>
          </View>
        ))
      )}
    </View>
  );
}

type FunctionLineProps = {
  booking: BookingSummary;
  names: Names;
  onOpen: (bookingId: string) => void;
};

function FunctionLine({ booking, names, onOpen }: FunctionLineProps) {
  const t = useTranslations('today');
  const occasion = useTranslations('booking.occasion');
  const where = booking.slot
    ? `${names.shifts[booking.slot.shiftId] ?? '—'} · ${names.halls[booking.slot.hallId] ?? '—'}`
    : '';

  return (
    <Pressable
      accessibilityHint={t('opensDashboard')}
      accessibilityRole="link"
      className="flex-row items-center gap-3 py-3"
      onPress={() => {
        onOpen(booking.id);
      }}
    >
      <View className="flex-1 gap-0.5">
        <Text className="font-medium text-foreground" numberOfLines={1}>
          {booking.familyName}
        </Text>
        <Text className="text-sm text-muted" numberOfLines={1}>
          {`${occasion(booking.occasion)} · ${where}`}
        </Text>
      </View>
      <BookingStatusChip status={booking.status} />
    </Pressable>
  );
}
