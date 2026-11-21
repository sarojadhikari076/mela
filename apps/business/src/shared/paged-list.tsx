import { Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Button, SearchField, Separator, Spinner, useThemeColor } from 'heroui-native';
import type { ReactElement, ReactNode } from 'react';
import { FlatList, Platform, RefreshControl, View } from 'react-native';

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
  failed: boolean;
  onRetry: () => void;
  hasMore: boolean;
  onMore: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
};

/**
 * A tab's long list (doc 23's M5): read a page at a time as it's scrolled, pulled down to read
 * again, with its header and filters scrolling with it, and what it says when it's empty or
 * couldn't be read. The orders and the issues both.
 */
export function PagedList<Row>(props: PagedListProps<Row>) {
  const { rows, words, failed, hasMore } = props;
  const accent = useThemeColor('accent');

  return (
    <Screen edges={Platform.OS === 'ios' ? ['left', 'right'] : ['top', 'left', 'right']}>
      <FlatList
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={
          rows === undefined ? (
            failed ? (
              <View className="gap-3">
                <Text className="text-base text-foreground">{words.failed}</Text>
                <Button className="self-start" onPress={props.onRetry} variant="secondary">
                  {words.retry}
                </Button>
              </View>
            ) : (
              <Spinner />
            )
          ) : (
            <View className="gap-1 py-3">
              <Text className="text-base font-medium text-foreground">{words.emptyTitle}</Text>
              <Text className="text-sm text-muted">{words.emptyHint}</Text>
            </View>
          )
        }
        ListFooterComponent={hasMore ? <Spinner /> : undefined}
        ListHeaderComponent={props.top}
        contentContainerClassName="p-6"
        contentInsetAdjustmentBehavior="automatic"
        data={rows ?? []}
        keyExtractor={props.keyOf}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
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
        renderItem={({ item }) => props.render(item)}
      />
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
          autoComplete="off"
          autoCorrect={false}
          placeholder={label}
        />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}
