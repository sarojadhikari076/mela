import {
  BOOKING_STATUSES,
  type BookingList,
  type BookingRow,
  type BookingStatus,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { ListSearch, PagedList, type PagedListWords } from '@mela/native/ui/paged-list';
import { ListRow, type RowTone } from '@mela/native/ui/row';
import type { RowAction, RowMenu, RowSwipes } from '@mela/native/ui/row-actions';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { useShortSlotText, type Names } from '../../shared/slot-text';

import type { BookingsFilter } from './bookings-query';

const ALL = 'ALL';

export type BookingsScreenProps = {
  header: ReactNode;
  /** The pages read so far, or undefined while the first is read. */
  pages: readonly BookingList[] | undefined;
  failed: boolean;
  filter: BookingsFilter;
  /** The search as typed, which the filter follows a moment later. */
  search: string;
  names: Names;
  notices?: ReactNode;
  isRefreshing: boolean;
  /** Whether another page waits past the last row. */
  hasMore: boolean;
  onSearch: (text: string) => void;
  onStatus: (status: BookingsFilter['status']) => void;
  onRefresh: () => void;
  onRetry: () => void;
  onLoadMore: () => void;
  onOpen: (bookingId: string) => void;
  /** Dials a family, from a swipe across their line or its menu. */
  onCall: (phone: string) => void;
  /** Records money a family brought, from their line; absent for a role that can't. */
  onRecordPayment?: (bookingId: string) => void;
};

/**
 * A venue's enquiries and bookings (doc 22, decision 822; decisions 997 and 1015): a search by name
 * or number, the states as pills each with its count, then the families as a plain list, 25 at a
 * time as the list scrolls.
 */
export function BookingsScreen(props: BookingsScreenProps) {
  const { pages, names, onOpen, onCall, onRecordPayment } = props;
  const t = useTranslations('bookings.list');
  const words = useEmptyWords(props);
  const rows = pages?.flatMap(({ items }) => items);
  const total = pages?.[0]?.total;

  return (
    <PagedList
      // A state with none in it offers the way back to every booking.
      emptyAction={
        props.filter.status === null
          ? undefined
          : {
              label: t('showAll'),
              onPress: () => {
                props.onStatus(null);
              },
            }
      }
      emptyIcon="inbox"
      failed={props.failed}
      hasMore={props.hasMore}
      isRefreshing={props.isRefreshing}
      keyOf={({ id }) => id}
      onMore={props.onLoadMore}
      onRefresh={props.onRefresh}
      onRetry={props.onRetry}
      render={(row) => (
        <BookingLine
          names={names}
          onCall={onCall}
          onOpen={() => {
            onOpen(row.id);
          }}
          onRecordPayment={onRecordPayment}
          row={row}
        />
      )}
      rows={rows}
      summary={total === undefined ? undefined : t('count', { count: total })}
      top={<Top {...props} />}
      words={words}
    />
  );
}

/** What an empty list says: none yet, none that match, or none in the state chosen. */
function useEmptyWords({ pages, filter }: BookingsScreenProps): PagedListWords {
  const t = useTranslations('bookings.list');
  const isSearched = filter.q !== '';
  const nothingAtAll = pages?.[0]?.counts.ALL === 0 && !isSearched;
  const words = { failed: t('failed'), retry: t('retry') };

  if (nothingAtAll) {
    return { ...words, emptyTitle: t('noneYet'), emptyHint: t('noneYetHint') };
  }

  if (isSearched || filter.status === null) {
    return { ...words, emptyTitle: t('noMatch'), emptyHint: t('noMatchHint') };
  }

  // The pill for every booking sits just above, as the way back.
  return { ...words, emptyTitle: t(`none.${filter.status}`), emptyHint: t('noneYetHint') };
}

/** The header, the search and the state pills, which scroll away with the list. */
function Top({ header, notices, search, filter, pages, onSearch, onStatus }: BookingsScreenProps) {
  const t = useTranslations('bookings.list');
  const counts = pages?.[0]?.counts;

  return (
    <View className="gap-4">
      {header}
      {notices}
      <ListSearch label={t('search')} onChange={onSearch} value={search} />
      <Choice
        label={t('title')}
        onChange={(status) => {
          onStatus(BOOKING_STATUSES.find((each) => each === status) ?? null);
        }}
        options={[
          { value: ALL, label: t('all'), count: counts?.ALL },
          ...BOOKING_STATUSES.map((status) => ({
            value: status,
            label: t(`tab.${status}`),
            count: counts?.[status],
          })),
        ]}
        value={filter.status ?? ALL}
      />
    </View>
  );
}

type BookingLineProps = Pick<BookingsScreenProps, 'onCall' | 'onRecordPayment'> & {
  row: BookingRow;
  names: Names;
  onOpen: () => void;
};

/** Money is recorded against a booking that is held or confirmed and still owes some. */
const TAKES_PAYMENT: ReadonlySet<BookingStatus> = new Set(['HELD', 'CONFIRMED']);

/**
 * What a family's line offers beyond opening it (decision 1082): a swipe from the start calls
 * them, as Phone's recents do, one from the end records the money they brought, and a long press
 * offers both with the booking itself. Each is what the booking's own page does.
 */
function useLineActions({ row, onCall, onOpen, onRecordPayment }: Omit<BookingLineProps, 'names'>) {
  const t = useTranslations('bookings.list.row');
  const cancel = useTranslations('slot');
  const { phone } = row;
  const call: RowAction | undefined =
    phone === null
      ? undefined
      : {
          label: t('call'),
          icon: 'call',
          tone: 'success',
          onPress: () => {
            onCall(phone);
          },
        };
  const payment: RowAction | undefined =
    onRecordPayment !== undefined && TAKES_PAYMENT.has(row.status) && (row.dueMinor ?? 1) > 0
      ? {
          label: t('payment'),
          icon: 'cash',
          tone: 'accent',
          onPress: () => {
            onRecordPayment(row.id);
          },
        }
      : undefined;
  const swipes: RowSwipes = { leading: call, trailing: payment ? [payment] : [] };
  const menu: RowMenu = {
    title: row.familyName,
    cancel: cancel('cancel'),
    actions: [
      { label: t('open'), icon: 'chevronRight', onPress: onOpen },
      ...(call ? [call] : []),
      ...(payment ? [{ ...payment, label: t('recordPayment') }] : []),
    ],
  };

  return { swipes, menu };
}

/** What a state's line says by its colour: a hold amber, the rest quiet, a cancellation by its word. */
const STATUS_TONES = {
  ENQUIRY: 'muted',
  HELD: 'warning',
  CONFIRMED: 'muted',
  COMPLETED: 'muted',
  CANCELLED: 'muted',
} as const satisfies Record<BookingStatus, RowTone>;

/**
 * A family as a mailbox lists a message (decision 1015): their name, then under it how the
 * booking stands in words and its colour, and the day, hall and shift it has or asked for; what is
 * still due at the end, or paid in green. Confirmed is how a booking usually stands, so only the
 * other states say so.
 */
function BookingLine({ row, names, onOpen, onCall, onRecordPayment }: BookingLineProps) {
  const t = useTranslations('bookings.list');
  const { swipes, menu } = useLineActions({ row, onOpen, onCall, onRecordPayment });
  const status = useTranslations('booking.status');
  const slotText = useShortSlotText(names);
  const isDue = row.dueMinor !== null && row.dueMinor > 0;
  const isPaid = row.dueMinor === 0;

  return (
    <ListRow
      menu={menu}
      onPress={onOpen}
      swipes={swipes}
      subtitle={[
        row.status === 'CONFIRMED' ? '' : status(row.status),
        row.slot ? slotText(row.slot) : t('noSlot'),
      ]
        .filter((part) => part !== '')
        .join(' · ')}
      subtitleTone={STATUS_TONES[row.status]}
      title={row.familyName}
      // In the booking's own currency, which a past one keeps when the venue's changes (1079).
      value={
        isDue
          ? formatMoney({ amountMinor: row.dueMinor ?? 0, currency: row.currency })
          : isPaid
            ? t('paid')
            : undefined
      }
      valueDetail={isDue ? t('dueShort') : undefined}
      valueTone={isPaid ? 'success' : undefined}
    />
  );
}
