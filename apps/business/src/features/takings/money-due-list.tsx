import type { MoneyDue } from '@mela/contracts';
import { adDay, bsDate, formatMoney } from '@mela/i18n';
import { EmptyState } from '@mela/native/ui/empty-state';
import { Icon } from '@mela/native/ui/icon';
import { ListCard, ListRow } from '@mela/native/ui/row';
import type { RowAction, RowMenu, RowSwipes } from '@mela/native/ui/row-actions';
import { HeadlineFigure } from '@mela/native/ui/stat';
import { Button } from 'heroui-native';
import { useLocale, useTranslations } from 'use-intl';

import { useShortDay } from '../../shared/short-dates';

type DueBooking = MoneyDue['bookings'][number];

type MoneyDueListProps = {
  due: MoneyDue;
  onOpen: (bookingId: string) => void;
  onRemind: (booking: DueBooking) => void;
  /** Records money the family brought, from their line; absent for a role that can't. */
  onRecordPayment?: (bookingId: string) => void;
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
 * as the page's headline figure, then each family as a plain row with a reminder at its end, sent
 * from the manager's own phone, which costs nothing (doc 22's sixth rule).
 */
export function MoneyDueList({ due, onOpen, onRemind, onRecordPayment }: MoneyDueListProps) {
  const t = useTranslations('money.page');
  const language = useLocale();
  const amount = (amountMinor: number) => formatMoney({ amountMinor, currency: due.currency });
  const by = t('dueBy', { date: `${bsDate(due.by, language)} (${adDay(due.by, language)})` });
  const bookings = inCallingOrder(due.bookings);

  return (
    <>
      <HeadlineFigure
        accessibilityLabel={`${by}, ${amount(due.dueByMinor)}`}
        footnote={
          due.overdueMinor > 0 ? t('overdue', { amount: amount(due.overdueMinor) }) : undefined
        }
        footnoteTone="danger"
        label={by}
        value={amount(due.dueByMinor)}
      />
      {bookings.length === 0 ? (
        <EmptyState icon="checkCircle" isInline title={t('dueEmpty')} tone="success" />
      ) : (
        <ListCard>
          {bookings.map((booking) => (
            <DueLine
              amount={amount}
              booking={booking}
              key={booking.bookingId}
              onOpen={onOpen}
              onRecordPayment={onRecordPayment}
              onRemind={onRemind}
            />
          ))}
        </ListCard>
      )}
    </>
  );
}

type DueLineProps = Omit<MoneyDueListProps, 'due'> & {
  booking: DueBooking;
  amount: (amountMinor: number) => string;
};

/**
 * A family that owes, as a ledger line (decision 1015): what is overdue under their name in red,
 * or when the next instalment, or their function, falls due; what they owe at the end; and the
 * reminder beside the row, a button of its own for VoiceOver and TalkBack.
 */
function DueLine({ booking, amount, onOpen, onRemind, onRecordPayment }: DueLineProps) {
  const t = useTranslations('money.page');
  const row = useTranslations('money.page.row');
  const cancel = useTranslations('slot');
  // The same two things the reminder button and the booking's page do, now a swipe each way (a
  // tab's own list may lead) and a long press's menu (decision 1082).
  const remind: RowAction = {
    label: row('remind'),
    icon: 'send',
    tone: 'success',
    onPress: () => {
      onRemind(booking);
    },
  };
  const payment: RowAction | undefined = onRecordPayment && {
    label: row('recordPayment'),
    icon: 'cash',
    tone: 'accent',
    onPress: () => {
      onRecordPayment(booking.bookingId);
    },
  };
  const swipes: RowSwipes = {
    leading: { ...remind, label: row('remindShort') },
    trailing: payment ? [{ ...payment, label: row('payment') }] : [],
  };
  const menu: RowMenu = {
    title: booking.familyName,
    cancel: cancel('cancel'),
    actions: [
      {
        label: row('open'),
        icon: 'chevronRight',
        onPress: () => {
          onOpen(booking.bookingId);
        },
      },
      remind,
      ...(payment ? [payment] : []),
    ],
  };
  const day = useShortDay();
  const isOverdue = booking.overdueMinor > 0;

  return (
    <ListRow
      accessory={
        <Button
          accessibilityLabel={t('remindVia', { family: booking.familyName })}
          className="size-9"
          isIconOnly
          onPress={() => {
            onRemind(booking);
          }}
          size="sm"
          variant="secondary"
        >
          <Icon name="send" size={15} tone="accent-soft-foreground" />
        </Button>
      }
      menu={menu}
      onPress={() => {
        onOpen(booking.bookingId);
      }}
      subtitle={
        isOverdue
          ? t('overdue', { amount: amount(booking.overdueMinor) })
          : booking.nextDueOn
            ? t('next', { date: day(booking.nextDueOn) })
            : t('function', { date: day(booking.date) })
      }
      subtitleTone={isOverdue ? 'danger' : 'muted'}
      swipes={swipes}
      title={booking.familyName}
      value={amount(booking.dueByMinor)}
    />
  );
}
