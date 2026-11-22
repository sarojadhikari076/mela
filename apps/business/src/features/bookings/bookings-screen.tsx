import { surnameOf, BOOKING_STATUSES, type BookingList, type BookingRow } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { ListRow } from '@mela/native/ui/row';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { InitialsAvatar } from '../../shared/initials-avatar';
import { ListSearch, PagedList, type PagedListWords } from '../../shared/paged-list';
import { useSlotText, type Names } from '../../shared/slot-text';
import { BookingStatusChip } from '../../shared/status-chip';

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
 * or number, the states as pills each with its count, then the families on one card, 25 at a time
 * as the list scrolls. A row is a ledger line: the family and the function under it, what is due
 * and its state at the end.
 */
export function BookingsScreen(props: BookingsScreenProps) {
  const { pages, names, onOpen } = props;
  const t = useTranslations('bookings.list');
  const words = useEmptyWords(props);
  const rows = pages?.flatMap(({ items }) => items);
  const currency = pages?.[0]?.currency ?? 'NPR';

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
      hasLeading
      hasMore={props.hasMore}
      isRefreshing={props.isRefreshing}
      keyOf={({ id }) => id}
      onMore={props.onLoadMore}
      onRefresh={props.onRefresh}
      onRetry={props.onRetry}
      render={(row) => (
        <BookingLine
          currency={currency}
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

type BookingLineProps = { row: BookingRow; names: Names; currency: string; onOpen: () => void };

/**
 * The family, by the first letter of their name; the function, or what they asked for, under it;
 * what is still due at the end, with the booking's state under that.
 */
function BookingLine({ row, names, currency, onOpen }: BookingLineProps) {
  const t = useTranslations('bookings.list');
  const slotText = useSlotText(names);
  const isStanding =
    row.status === 'HELD' || row.status === 'CONFIRMED' || row.status === 'COMPLETED';
  const where = !row.slot
    ? t('noSlot')
    : isStanding
      ? slotText(row.slot)
      : t('askedFor', { slot: slotText(row.slot) });
  const isDue = row.dueMinor !== null && row.dueMinor > 0;

  return (
    <ListRow
      leading={<InitialsAvatar name={surnameOf(row.familyName)} size="sm" />}
      onPress={onOpen}
      subtitle={where}
      title={row.familyName}
      trailing={<BookingStatusChip status={row.status} />}
      value={
        isDue
          ? t('due', { amount: formatMoney({ amountMinor: row.dueMinor ?? 0, currency }) })
          : undefined
      }
      valueDetail={row.dueMinor === 0 ? t('paid') : undefined}
    />
  );
}
