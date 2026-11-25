import type { Language, OccasionKind } from '@mela/contracts';
import { DetailSkeleton } from '@mela/native/ui/skeletons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useLocale } from 'use-intl';

import { contactsQuery } from '../../features/account/account-query';
import { StartForm } from '../../features/occasion/start-form';
import { occasionKeys, saaitQuery, startOccasion } from '../../shared/family/occasions-api';
import { FunctionNotOpen } from '../../shared/family/with-function';
import { PageScroll, Waiting } from '../../shared/page-frame';
import { placeOptions } from '../../shared/place-words';
import { placesQuery } from '../../shared/places';
import { useProblemWords } from '../../shared/problem-words';
import { useCurrentSession } from '../../shared/session';

/**
 * Starting a function from the phone (decision 1115), with the account's mobile as its host
 * (decision 1127): signed out, signing in first; an account with no mobile proves one first, as
 * Mine's does, since a function's host is a mobile (decision 1125).
 */
export default function StartOccasionRoute() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const language: Language = useLocale() === 'ne' ? 'ne' : 'en';
  const problemWords = useProblemWords();
  const { isRestoring, isSignedIn } = useCurrentSession();
  const mobiles = useQuery({ ...contactsQuery, enabled: isSignedIn });
  const [kind, setKind] = useState<OccasionKind | null>(null);
  const saait = useQuery({ ...saaitQuery(kind ?? 'WEDDING'), enabled: kind !== null });
  const places = useQuery(placesQuery);
  const options = useMemo(
    () => (places.data ? placeOptions(places.data, language) : null),
    [places.data, language],
  );

  if (!isRestoring && !isSignedIn) {
    return <FunctionNotOpen access="signedOut" retryTo="/occasion/new" />;
  }

  if (mobiles.data === undefined) {
    return (
      <Waiting>
        <DetailSkeleton />
      </Waiting>
    );
  }

  if (!mobiles.data.some(({ kind }) => kind === 'PHONE')) {
    return <Redirect href={{ pathname: '/function-gate', params: { purpose: 'start' } }} />;
  }

  return (
    <PageScroll hasFields>
      <StartForm
        kind={kind}
        language={language}
        onKind={setKind}
        onStart={async (input) => {
          const result = await startOccasion(input);

          if (!result.ok) {
            return problemWords(result);
          }

          // The list has it before its page opens, which finds the function in it.
          await queryClient.refetchQueries({ queryKey: occasionKeys.list, type: 'all' });
          router.replace({ pathname: '/occasion/[id]', params: { id: result.occasion.id } });

          return null;
        }}
        places={options}
        saait={kind === null ? [] : (saait.data ?? [])}
      />
    </PageScroll>
  );
}
