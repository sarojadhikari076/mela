import { surnameOf, type MoneyDue } from '@mela/contracts';
import { adDay, bsDate, formatMoney } from '@mela/i18n';
import { EmptyState } from '@mela/native/ui/empty-state';
import { Icon } from '@mela/native/ui/icon';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { StatCard } from '@mela/native/ui/stat';
import { Button, Chip } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { InitialsAvatar } from '../../shared/initials-avatar';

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
 * What bookings owe on instalments due in the week ahead (decisions 726, 999 and 1015): the sum
 * as the headline figure, then each family on one card with a reminder at its end, sent from the
 * manager's own phone, which costs nothing (doc 22's sixth rule).
 */
export function MoneyDueList({ due, onOpen, onRemind }: MoneyDueListProps) {
  const t = useTranslations('money.page');
  const language = useLocale();
  const amount = (amountMinor: number) => formatMoney({ amountMinor, currency: due.currency });
  const by = t('dueBy', { date: `${bsDate(due.by, language)} (${adDay(due.by, language)})` });
  const bookings = inCallingOrder(due.bookings);

  return (
    <View className="gap-3">
      <StatCard
        accessibilityLabel={`${by}, ${amount(due.dueByMinor)}`}
        icon="clock"
        isHero
        label={by}
        value={amount(due.dueByMinor)}
      />
      {bookings.length === 0 ? (
        <EmptyState icon="checkCircle" isFramed title={t('dueEmpty')} tone="success" />
      ) : (
        <ListCard inset="leading">
          {bookings.map((booking) => (
            <DueLine
              amount={amount}
              booking={booking}
              key={booking.bookingId}
              onOpen={onOpen}
              onRemind={onRemind}
            />
          ))}
        </ListCard>
      )}
    </View>
  );
}

type DueLineProps = Omit<MoneyDueListProps, 'due'> & {
  booking: DueBooking;
  amount: (amountMinor: number) => string;
};

/**
 * A family that owes: when the next instalment falls due, or their function; what they owe at the
 * end, with what is overdue under it in red; and the reminder beside the row, a button of its own
 * for VoiceOver and TalkBack.
 */
function DueLine({ booking, amount, onOpen, onRemind }: DueLineProps) {
  const t = useTranslations('money.page');
  const language = useLocale();
  const day = (date: string) => `${bsDate(date, language)} (${adDay(date, language)})`;

  return (
    <ListRow
      accessory={
        <Button
          accessibilityLabel={t('remindVia', { family: booking.familyName })}
          isIconOnly
          onPress={() => {
            onRemind(booking);
          }}
          size="sm"
          variant="secondary"
        >
          <Icon name="send" size={16} tone="accent-soft-foreground" />
        </Button>
      }
      leading={<InitialsAvatar name={surnameOf(booking.familyName)} size="sm" />}
      onPress={() => {
        onOpen(booking.bookingId);
      }}
      subtitle={
        booking.nextDueOn
          ? t('next', { date: day(booking.nextDueOn) })
          : t('function', { date: day(booking.date) })
      }
      subtitleLines={2}
      title={booking.familyName}
      trailing={
        booking.overdueMinor > 0 ? (
          <Chip color="danger" size="sm" variant="soft">
            {t('overdue', { amount: amount(booking.overdueMinor) })}
          </Chip>
        ) : undefined
      }
      value={amount(booking.dueByMinor)}
    />
  );
}
