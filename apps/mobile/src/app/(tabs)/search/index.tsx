import { CATEGORY_SLUGS } from '@mela/buyer-core';
import { Screen } from '@mela/native/screen';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useThemeColor } from 'heroui-native';
import { useRef, useState } from 'react';
import { Platform } from 'react-native';
import type { SearchBarCommands } from 'react-native-screens';
import { useTranslations } from 'use-intl';

import { useRecentSearches, useSettled } from '../../../features/discover/recent-searches';
import { SearchHeader } from '../../../features/discover/search-header';
import { Browse, Results } from '../../../features/discover/search-screen';
import { useOpenEvent } from '../../../features/discover/use-open-event';
import { eventsQuery } from '../../../shared/public-events';

/** Android draws its own head here, under the status bar; the tab bar keeps the foot clear. */
const SEARCH_EDGES = ['top', 'right', 'left'] as const;

/** Fewer letters than this match too much to be worth asking. */
const SHORTEST = 2;

/**
 * Search (decision 1038): iOS's own search field in the header, every listed event matched as the
 * typing pauses, and before any typing the last few searches and every kind of event to browse.
 */
export default function SearchRoute() {
  const t = useTranslations('search');
  const router = useRouter();
  const [muted, foreground] = useThemeColor(['muted', 'foreground']);
  const field = useRef<SearchBarCommands>(null);
  const [typed, setTyped] = useState('');
  const query = useSettled(typed.trim());
  const isSearching = query.length >= SHORTEST;
  const results = useInfiniteQuery({ ...eventsQuery({ q: query }), enabled: isSearching });
  const { recent, remember, clear } = useRecentSearches();
  const open = useOpenEvent();

  const body = isSearching ? (
    <Results
      events={results.data?.pages[0]?.items}
      isError={results.isError}
      onOpen={(slug) => {
        remember(query);
        open.onOpen(slug);
      }}
      onPressIn={open.onPressIn}
      onRetry={() => {
        void results.refetch();
      }}
      query={query}
    />
  ) : (
    <Browse
      onCategory={(category) => {
        router.push({ pathname: '/events', params: { category: CATEGORY_SLUGS[category] } });
      }}
      onClearRecent={clear}
      onFree={() => {
        router.push({ pathname: '/events', params: { price: 'free' } });
      }}
      onRecent={(said) => {
        field.current?.setText(said);
        setTyped(said);
      }}
      recent={recent}
    />
  );

  if (Platform.OS === 'android') {
    return (
      <Screen edges={SEARCH_EDGES}>
        <SearchHeader
          onChange={setTyped}
          placeholder={t('placeholder')}
          title={t('title')}
          value={typed}
        />
        {body}
      </Screen>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <Stack.SearchBar
        ref={field}
        autoCapitalize="none"
        hideWhenScrolling={false}
        hintTextColor={muted}
        onCancelButtonPress={() => {
          setTyped('');
        }}
        onChangeText={({ nativeEvent }) => {
          setTyped(nativeEvent.text);
        }}
        onSearchButtonPress={({ nativeEvent }) => {
          remember(nativeEvent.text);
        }}
        placeholder={t('placeholder')}
        textColor={foreground}
      />
      {body}
    </>
  );
}
