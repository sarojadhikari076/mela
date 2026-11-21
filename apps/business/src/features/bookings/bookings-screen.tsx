import { BOOKING_STATUSES, type BookingList, type BookingRow } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Button, SearchField, Spinner, TagGroup } from 'heroui-native';
import type { ReactNode } from 'react';
import { FlatList, Platform, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useTranslations } from 'use-intl';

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
  isLoadingMore: boolean;
  onSearch: (text: string) => void;
  onStatus: (status: BookingsFilter['status']) => void;
  onRefresh: () => void;
  onRetry: () => void;
  onLoadMore: () => void;
  onOpen: (bookingId: string) => void;
};

/**
 * A venue's enquiries and bookings (doc 22, decision 822; decision 997): a search by name or
 * number, a tag a state with its count, then the families, 25 at a time as the list scrolls. A row
 * is a ledger line: the family and its state, the function under it, what is due beside it.
 */
export function BookingsScreen(props: BookingsScreenProps) {
  const { pages, names, isRefreshing, isLoadingMore, onRefresh, onLoadMore, onOpen } = props;
  const rows = pages?.flatMap(({ items }) => items) ?? [];
  const currency = pages?.[0]?.currency ?? 'NPR';

  return (
    <Screen edges={Platform.OS === 'ios' ? ['left', 'right'] : ['top', 'left', 'right']}>
      <FlatList
        ItemSeparatorComponent={Gap}
        ListEmptyComponent={<Empty {...props} />}
        ListFooterComponent={isLoadingMore ? <Spinner className="mt-4 self-center" /> : undefined}
        ListHeaderComponent={<Top {...props} />}
        contentContainerClassName="p-6"
        contentInsetAdjustmentBehavior="automatic"
        data={rows}
        keyExtractor={({ id }) => id}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        onEndReached={onLoadMore}
        onEndReachedThreshold={0.5}
        refreshControl={<RefreshControl onRefresh={onRefresh} refreshing={isRefreshing} />}
        renderItem={({ item }) => (
          <Row
            currency={currency}
            names={names}
            onOpen={() => {
              onOpen(item.id);
            }}
            row={item}
          />
        )}
      />
    </Screen>
  );
}

function Gap() {
  return <View className="h-2" />;
}

/** The header, the search and the state tags, which scroll away with the list. */
function Top({ header, notices, search, filter, pages, onSearch, onStatus }: BookingsScreenProps) {
  const t = useTranslations('bookings.list');
  const counts = pages?.[0]?.counts;
  const label = (text: string, count: number | undefined) =>
    count === undefined ? text : `${text} ${String(count)}`;

  return (
    <View className="mb-4 gap-4">
      {header}
      {notices}
      <SearchField onChange={onSearch} value={search}>
        <SearchField.Group>
          <SearchField.SearchIcon />
          <SearchField.Input
            accessibilityLabel={t('search')}
            // A family's name or number, never the phone's own details or a word to correct.
            autoComplete="off"
            autoCorrect={false}
            placeholder={t('search')}
            spellCheck={false}
            textContentType="none"
          />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
      >
        <TagGroup
          onSelectionChange={(keys) => {
            const [status] = [...keys];

            onStatus(BOOKING_STATUSES.find((each) => each === status) ?? null);
          }}
          selectedKeys={[filter.status ?? ALL]}
          selectionMode="single"
          size="sm"
        >
          <TagGroup.List className="flex-nowrap">
            <TagGroup.Item id={ALL}>{label(t('all'), counts?.ALL)}</TagGroup.Item>
            {BOOKING_STATUSES.map((status) => (
              <TagGroup.Item key={status} id={status}>
                {label(t(`tab.${status}`), counts?.[status])}
              </TagGroup.Item>
            ))}
          </TagGroup.List>
        </TagGroup>
      </ScrollView>
    </View>
  );
}

/** Nothing to list: still reading, couldn't read, none yet, or none that match. */
function Empty({ pages, failed, filter, onRetry, onStatus }: BookingsScreenProps) {
  const t = useTranslations('bookings.list');

  if (pages === undefined) {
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

  const isSearched = filter.q !== '';
  const nothingAtAll = pages[0]?.counts.ALL === 0 && !isSearched;

  if (nothingAtAll) {
    return <Line title={t('noneYet')} body={t('noneYetHint')} />;
  }

  if (isSearched || filter.status === null) {
    return <Line title={t('noMatch')} body={t('noMatchHint')} />;
  }

  return (
    <View className="items-start gap-3">
      <Text className="text-base text-muted">{t(`none.${filter.status}`)}</Text>
      <Button
        onPress={() => {
          onStatus(null);
        }}
        size="sm"
        variant="secondary"
      >
        {t('showAll')}
      </Button>
    </View>
  );
}

type LineProps = { title: string; body: string };

function Line({ title, body }: LineProps) {
  return (
    <View className="gap-1 py-8">
      <Text className="text-center text-base font-semibold text-foreground">{title}</Text>
      <Text className="text-center text-sm text-muted">{body}</Text>
    </View>
  );
}

type RowProps = { row: BookingRow; names: Names; currency: string; onOpen: () => void };

/** The family and its state; the function, or what they asked for; what is still due. */
function Row({ row, names, currency, onOpen }: RowProps) {
  const t = useTranslations('bookings.list');
  const slotText = useSlotText(names);
  const isStanding =
    row.status === 'HELD' || row.status === 'CONFIRMED' || row.status === 'COMPLETED';
  const where = !row.slot
    ? t('noSlot')
    : isStanding
      ? slotText(row.slot)
      : t('askedFor', { slot: slotText(row.slot) });
  const due =
    row.dueMinor === null
      ? null
      : row.dueMinor === 0
        ? t('paid')
        : t('due', { amount: formatMoney({ amountMinor: row.dueMinor, currency }) });

  return (
    <Pressable
      accessibilityRole="button"
      className="gap-1.5 rounded-2xl bg-surface px-4 py-3 active:opacity-70"
      onPress={onOpen}
    >
      <View className="flex-row items-center justify-between gap-3">
        <Text className="shrink text-base font-semibold text-foreground" numberOfLines={1}>
          {row.familyName}
        </Text>
        <BookingStatusChip status={row.status} />
      </View>
      <Text className={`text-sm ${row.slot ? 'text-foreground' : 'text-muted'}`} numberOfLines={2}>
        {where}
      </Text>
      {due !== null && (
        <Text
          className={`text-sm tabular-nums ${row.dueMinor === 0 ? 'text-muted' : 'text-foreground'}`}
        >
          {due}
        </Text>
      )}
    </Pressable>
  );
}
