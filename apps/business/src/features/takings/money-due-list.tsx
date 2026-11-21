import type { MoneyDue } from '@mela/contracts';
import { adDay, bsDate, formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button, Card, Chip, Separator } from 'heroui-native';
import { Fragment } from 'react';
import { Pressable, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

type DueBooking = MoneyDue['bookings'][number];

type MoneyDueListProps = {
  due: MoneyDue;
  onOpen: (bookingId: string) => void;
  onRemind: (booking: DueBooking) => void;
};

/**
 * Overdue first, then by the day it falls due, as a palace calls round (decision 825). A copy
 * sorted, as Hermes has no `toSorted`.
 */
export function inCallingOrder(bookings: readonly DueBooking[]): DueBooking[] {
  return [...bookings].sort((one, other) => {
    const overdueFirst = Number(other.overdueMinor > 0) - Number(one.overdueMinor > 0);

    return overdueFirst !== 0
      ? overdueFirst
      : (one.nextDueOn ?? one.date).localeCompare(other.nextDueOn ?? other.date);
  });
}

/**
 * What bookings owe on instalments due in the week ahead (decision 726; decision 999), each with a
 * reminder sent from the manager's own phone, which costs nothing (doc 22's sixth rule).
 */
export function MoneyDueList({ due, onOpen, onRemind }: MoneyDueListProps) {
  const t = useTranslations('money.page');
  const language = useLocale();
  const amount = (amountMinor: number) => formatMoney({ amountMinor, currency: due.currency });
  const day = (date: string) => `${bsDate(date, language)} (${adDay(date, language)})`;
  const bookings = inCallingOrder(due.bookings);

  return (
    <View className="gap-3">
      <View className="flex-row items-baseline justify-between gap-3">
        <Text className="flex-1 text-sm text-muted">{t('dueBy', { date: day(due.by) })}</Text>
        <Text className="text-base font-semibold tabular-nums text-foreground">
          {amount(due.dueByMinor)}
        </Text>
      </View>
      <Card className={bookings.length > 0 ? 'py-1' : undefined}>
        <Card.Body>
          {bookings.length === 0 ? (
            <Text className="text-sm text-muted">{t('dueEmpty')}</Text>
          ) : (
            bookings.map((booking, index) => (
              <Fragment key={booking.bookingId}>
                {index > 0 && <Separator />}
                <View className="flex-row items-center gap-3 py-2.5">
                  <Pressable
                    accessibilityRole="button"
                    className="flex-1 gap-0.5"
                    onPress={() => {
                      onOpen(booking.bookingId);
                    }}
                  >
                    <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
                      {booking.familyName}
                    </Text>
                    <Text className="text-sm text-muted">
                      {booking.nextDueOn
                        ? t('next', { date: day(booking.nextDueOn) })
                        : t('function', { date: day(booking.date) })}
                    </Text>
                    <Text className="text-sm font-medium tabular-nums text-foreground">
                      {amount(booking.dueByMinor)}
                    </Text>
                    {booking.overdueMinor > 0 && (
                      <Chip className="self-start" color="danger" size="sm" variant="soft">
                        {t('overdue', { amount: amount(booking.overdueMinor) })}
                      </Chip>
                    )}
                  </Pressable>
                  <Button
                    accessibilityLabel={t('remindVia', { family: booking.familyName })}
                    onPress={() => {
                      onRemind(booking);
                    }}
                    size="sm"
                    variant="secondary"
                  >
                    {t('remind')}
                  </Button>
                </View>
              </Fragment>
            ))
          )}
        </Card.Body>
      </Card>
    </View>
  );
}
