import type { Language, OccasionKind } from '@mela/contracts';
import { DetailSkeleton } from '@mela/native/ui/skeletons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useLocale } from 'use-intl';

import { StartForm } from '../../features/occasion/start-form';
import { occasionKeys, saaitQuery, startOccasion } from '../../shared/family/occasions-api';
import { useFamilyProofs } from '../../shared/family/use-family';
import { PageScroll, Waiting } from '../../shared/page-frame';
import { placeOptions } from '../../shared/place-words';
import { placesQuery } from '../../shared/places';
import { useProblemWords } from '../../shared/problem-words';

/**
 * Starting a function from the phone (decision 1115), with the first number on it as the host. A
 * phone with no number proved goes to the gate's start code first, as the storefront's does.
 */
export default function StartOccasionRoute() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const language: Language = useLocale() === 'ne' ? 'ne' : 'en';
  const problemWords = useProblemWords();
  const { proofs, isReading } = useFamilyProofs();
  const [kind, setKind] = useState<OccasionKind | null>(null);
  const saait = useQuery({ ...saaitQuery(kind ?? 'WEDDING'), enabled: kind !== null });
  const places = useQuery(placesQuery);
  const options = useMemo(
    () => (places.data ? placeOptions(places.data, language) : null),
    [places.data, language],
  );
  const [proof] = proofs;

  if (isReading) {
    return (
      <Waiting>
        <DetailSkeleton />
      </Waiting>
    );
  }

  if (proof === undefined) {
    return <Redirect href={{ pathname: '/function-gate', params: { purpose: 'start' } }} />;
  }

  return (
    <PageScroll hasFields>
      <StartForm
        kind={kind}
        language={language}
        onKind={setKind}
        onStart={async (input) => {
          const result = await startOccasion(proof, input);

          if (!result.ok) {
            return problemWords(result);
          }

          // The list has it before its page opens, which finds the number by it.
          await queryClient.refetchQueries({
            queryKey: occasionKeys.list(proof.phone),
            type: 'all',
          });
          router.replace({ pathname: '/occasion/[id]', params: { id: result.occasion.id } });

          return null;
        }}
        places={options}
        saait={kind === null ? [] : (saait.data ?? [])}
      />
    </PageScroll>
  );
}
