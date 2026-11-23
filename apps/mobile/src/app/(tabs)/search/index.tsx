import { CATEGORY_SLUGS } from '@mela/buyer-core';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useThemeColor } from 'heroui-native';
import { useRef, useState } from 'react';
import type { SearchBarCommands } from 'react-native-screens';
import { useTranslations } from 'use-intl';

import { useRecentSearches, useSettled } from '../../../features/discover/recent-searches';
import { Browse, Results } from '../../../features/discover/search-screen';
import { useOpenEvent } from '../../../features/discover/use-open-event';
import { eventsQuery } from '../../../shared/public-events';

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
      {isSearching ? (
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
      )}
    </>
  );
}
