import { FlashList } from '@shopify/flash-list';
import { SearchField, Separator, Spinner, useThemeColor } from 'heroui-native';
import type { ReactElement, ReactNode } from 'react';
import { Platform, RefreshControl, View } from 'react-native';

import { Screen } from '../screen';

import { CompactTitleProvider, useCompactBar } from './compact-bar';
import { EmptyState, ErrorState, type EmptyAction } from './empty-state';
import type { IconName } from './icon';
import { PlainRows } from './row';
import { RowsSkeleton } from './skeletons';

/** What a list says when it's empty, or when it couldn't be read. */
export type PagedListWords = {
  emptyTitle: string;
  emptyHint: string;
  failed: string;
  retry: string;
};

export type PagedListProps<Row> = {
  /** Above the rows: the tab's header, its search and its filters. */
  top: ReactElement;
  /** Undefined until the API has answered. */
  rows: Row[] | undefined;
  keyOf: (row: Row) => string;
  render: (row: Row) => ReactNode;
  words: PagedListWords;
  /** What an empty list's tile shows: what the list would hold. */
  emptyIcon?: IconName;
  /** The way on from an empty list, such as showing every state when one has none. */
  emptyAction?: EmptyAction;
  /** Rows lead with a tile or a date, so separators start past it. */
  hasLeading?: boolean;
  /**
   * Rows that draw themselves, such as an event's card with its artwork, keep their own padding
   * and need no line between them. Otherwise each is a plain row with a separator (the default).
   */
  rowsDrawThemselves?: boolean;
  /** While nothing has been read: the rows' shape, unless a list has its own. */
  skeleton?: ReactElement;
  failed: boolean;
  onRetry: () => void;
  hasMore: boolean;
  onMore: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
};

/** Rows run the screen's width; the header, the states and the rows' words keep 20 in. */
const CONTENT = { paddingTop: 8, paddingBottom: 24 } as const;

/**
 * A tab's long list (doc 23's M5): recycled by FlashList, read a page at a time as it's scrolled,
 * pulled down to read again, with its header and filters scrolling with it (decision 1015). Its
 * rows run the screen's width in the plain look, as iOS's Mail lists a mailbox, so their words get
 * the width a card would take. Before the first answer it shows the rows' shape, and when empty or
 * unread it says so with the way on.
 */
export function PagedList<Row>(props: PagedListProps<Row>) {
  const { rows, words, failed, hasMore, hasLeading = false, rowsDrawThemselves = false } = props;
  const accent = useThemeColor('accent');
  const compact = useCompactBar();

  return (
    <Screen edges={Platform.OS === 'ios' ? ['left', 'right'] : ['top', 'left', 'right']}>
      <CompactTitleProvider value={compact.setTitle}>
        <FlashList
          ItemSeparatorComponent={
            rowsDrawThemselves
              ? undefined
              : () => <Separator className={hasLeading ? 'ml-[68px]' : 'ml-5'} />
          }
          ListEmptyComponent={
            <View className="px-5">
              {rows === undefined ? (
                failed ? (
                  <ErrorState onRetry={props.onRetry} retry={words.retry} title={words.failed} />
                ) : (
                  (props.skeleton ?? <RowsSkeleton hasLeading={hasLeading} isPlain rows={8} />)
                )
              ) : (
                <EmptyState
                  action={props.emptyAction}
                  description={words.emptyHint}
                  icon={props.emptyIcon ?? 'inbox'}
                  title={words.emptyTitle}
                />
              )}
            </View>
          }
          ListFooterComponent={hasMore ? <Spinner className="mt-4 self-center" /> : undefined}
          ListHeaderComponent={<View className="px-5 pb-2">{props.top}</View>}
          contentContainerStyle={CONTENT}
          contentInsetAdjustmentBehavior="automatic"
          data={rows ?? []}
          keyExtractor={props.keyOf}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          onScroll={(event) => {
            compact.onOffset(event.nativeEvent.contentOffset.y);
          }}
          onEndReached={() => {
            if (hasMore) {
              props.onMore();
            }
          }}
          refreshControl={
            <RefreshControl
              colors={[accent]}
              onRefresh={props.onRefresh}
              refreshing={props.isRefreshing}
              tintColor={accent}
            />
          }
          renderItem={({ item }) =>
            rowsDrawThemselves ? (
              <View className="px-5">{props.render(item)}</View>
            ) : (
              <PlainRows>{props.render(item)}</PlainRows>
            )
          }
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
        />
      </CompactTitleProvider>
      {compact.bar}
    </Screen>
  );
}

type ListSearchProps = { label: string; value: string; onChange: (value: string) => void };

/**
 * A list's search box, read as the typing pauses: by name, email, code or note. Never corrected or
 * capitalised, as a code or an address is written as it is.
 */
export function ListSearch({ label, value, onChange }: ListSearchProps) {
  return (
    <SearchField onChange={onChange} value={value}>
      <SearchField.Group>
        <SearchField.SearchIcon />
        <SearchField.Input
          accessibilityLabel={label}
          autoCapitalize="none"
          // 40 points, as iOS's own search bars sit over a list, not a form's 48-point field.
          className="min-h-10"
          autoComplete="off"
          autoCorrect={false}
          placeholder={label}
        />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}
