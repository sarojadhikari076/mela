import {
  BOOKING_STATUSES,
  type BookingList,
  type BookingRow,
  type BookingStatus,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { ListSearch, PagedList, type PagedListWords } from '@mela/native/ui/paged-list';
import { ListRow, type RowTone } from '@mela/native/ui/row';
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
};

/**
 * A venue's enquiries and bookings (doc 22, decision 822; decisions 997 and 1015): a search by name
 * or number, the states as pills each with its count, then the families as a plain list, 25 at a
 * time as the list scrolls.
 */
export function BookingsScreen(props: BookingsScreenProps) {
  const { pages, names, onOpen } = props;
  const t = useTranslations('bookings.list');
  const words = useEmptyWords(props);
  const rows = pages?.flatMap(({ items }) => items);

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
          onOpen={() => {
            onOpen(row.id);
          }}
          row={row}
        />
      )}
      rows={rows}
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

type BookingLineProps = { row: BookingRow; names: Names; onOpen: () => void };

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
function BookingLine({ row, names, onOpen }: BookingLineProps) {
  const t = useTranslations('bookings.list');
  const status = useTranslations('booking.status');
  const slotText = useShortSlotText(names);
  const isDue = row.dueMinor !== null && row.dueMinor > 0;
  const isPaid = row.dueMinor === 0;

  return (
    <ListRow
      onPress={onOpen}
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
