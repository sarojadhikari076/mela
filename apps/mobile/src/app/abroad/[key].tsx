import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Linking } from 'react-native';

import { abroadPageQuery, bless } from '../../features/abroad/abroad-api';
import { AbroadScreen } from '../../features/abroad/abroad-screen';
import { failureOf } from '../../shared/family/family-api';
import { useProblemWords } from '../../shared/problem-words';

/**
 * A family's page from abroad, by the key in its link (decision 959). The stream opens in its own
 * app, YouTube's or Facebook's, as Mela hosts no video (decision 960).
 */
export default function AbroadRoute() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const problemWords = useProblemWords();
  const page = useQuery(abroadPageQuery(key));
  const failure = page.isError ? failureOf(page.error) : null;

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <AbroadScreen
        onBless={async (blessing) => {
          const result = await bless(key, blessing);

          return result.ok ? null : problemWords(result);
        }}
        onRetry={() => {
          void page.refetch();
        }}
        onWatch={(streamUrl) => {
          void Linking.openURL(streamUrl);
        }}
        page={page.data}
        problem={failure === null ? null : failure === 'unreachable' ? 'unreachable' : 'refused'}
      />
    </>
  );
}
