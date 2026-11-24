import { FlashList } from '@shopify/flash-list';
import { SearchField, Separator, Spinner, useThemeColor } from 'heroui-native';
import { useState, type ReactElement, type ReactNode } from 'react';
import { Platform, RefreshControl, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Screen } from '../screen';
import { Text } from '../text';

import { CompactTitleProvider, useCompactBar } from './compact-bar';
import { EmptyState, ErrorState, type EmptyAction } from './empty-state';
import type { IconName } from './icon';
import { useMotion } from './motion';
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
  /**
   * Over the rows, once they're read: how many there are with the filters on, such as "128
   * orders" (decision 1082), the way Mail says how many a search found.
   */
  summary?: string;
};

/** About the rows a phone shows at once, the ones that fade in as a list first arrives. */
const FIRST_SCREEN = 10;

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
  const { rows, hasMore, hasLeading = false, rowsDrawThemselves = false } = props;
  const accent = useThemeColor('accent');
  const compact = useCompactBar();
  const hasMotion = useMotion();
  // The list's height and its header's, so an empty or unread list's words sit in the middle of
  // the space under the header rather than just below it (decision 1082).
  const [listHeight, setListHeight] = useState(0);
  const [headerHeight, setHeaderHeight] = useState(0);
  const rest = Math.max(0, listHeight - headerHeight - CONTENT.paddingTop - CONTENT.paddingBottom);

  return (
    <Screen edges={Platform.OS === 'ios' ? ['left', 'right'] : ['top', 'left', 'right']}>
      <CompactTitleProvider value={compact.setTitle}>
        <FlashList
          ItemSeparatorComponent={
            rowsDrawThemselves
              ? undefined
              : () => <Separator className={hasLeading ? 'ml-[68px]' : 'ml-5'} />
          }
          ListEmptyComponent={<ListStates {...props} space={rest} />}
          ListFooterComponent={hasMore ? <Spinner className="mt-4 self-center" /> : undefined}
          ListHeaderComponent={
            <ListTop
              onHeight={setHeaderHeight}
              summary={rows !== undefined && rows.length > 0 ? props.summary : undefined}
              top={props.top}
            />
          }
          contentContainerStyle={CONTENT}
          contentInsetAdjustmentBehavior="automatic"
          data={rows ?? []}
          keyExtractor={props.keyOf}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          onLayout={(event) => {
            setListHeight(event.nativeEvent.layout.height);
          }}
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
          renderItem={({ item, index }) => (
            // The first screenful settles in as it arrives from the skeleton, a row after the
            // one above it; later rows, and rows a cell is reused for, simply draw (decision 1082).
            <Animated.View
              entering={
                hasMotion && index < FIRST_SCREEN
                  ? FadeIn.duration(220).delay(index * 24)
                  : undefined
              }
            >
              {rowsDrawThemselves ? (
                <View className="px-5">{props.render(item)}</View>
              ) : (
                <PlainRows>{props.render(item)}</PlainRows>
              )}
            </Animated.View>
          )}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
        />
      </CompactTitleProvider>
      {compact.bar}
    </Screen>
  );
}

type ListStatesProps<Row> = Pick<
  PagedListProps<Row>,
  'rows' | 'failed' | 'words' | 'onRetry' | 'skeleton' | 'hasLeading' | 'emptyAction' | 'emptyIcon'
> & {
  /** The height under the header, which an empty or unread list's words sit in the middle of. */
  space: number;
};

/** What the list shows before its rows or without them: their shape, or why there are none. */
function ListStates<Row>({ rows, failed, words, space, ...props }: ListStatesProps<Row>) {
  if (rows === undefined && !failed) {
    return (
      <View className="px-5">
        {props.skeleton ?? <RowsSkeleton hasLeading={props.hasLeading} isPlain rows={8} />}
      </View>
    );
  }

  return (
    <View className="justify-center px-5" style={{ minHeight: space * 0.85 }}>
      {rows === undefined ? (
        <ErrorState onRetry={props.onRetry} retry={words.retry} title={words.failed} />
      ) : (
        <EmptyState
          action={props.emptyAction}
          description={words.emptyHint}
          icon={props.emptyIcon ?? 'inbox'}
          title={words.emptyTitle}
        />
      )}
    </View>
  );
}

type ListTopProps = {
  top: ReactElement;
  summary: string | undefined;
  onHeight: (height: number) => void;
};

/** Over the rows: the tab's header, search and filters, then how many there are. */
function ListTop({ top, summary, onHeight }: ListTopProps) {
  return (
    <View
      className="px-5 pb-2"
      onLayout={(event) => {
        onHeight(event.nativeEvent.layout.height);
      }}
    >
      {top}
      {summary !== undefined && (
        <Text accessibilityLiveRegion="polite" className="pt-3 text-sm text-muted tabular-nums">
          {summary}
        </Text>
      )}
    </View>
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
