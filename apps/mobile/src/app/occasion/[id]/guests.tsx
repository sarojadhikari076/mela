import { occasionCan } from '@mela/contracts';
import { usePull } from '@mela/native/pull';
import { DetailSkeleton } from '@mela/native/ui/skeletons';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { useGuestActions } from '../../../features/family/guest-actions';
import { GuestsScreen } from '../../../features/family/guests-screen';
import { OccasionTitle } from '../../../features/occasion/occasion-title';
import { useOccasionWords } from '../../../features/occasion/occasion-words';
import { functionGuests, guestsQuery } from '../../../shared/family/guests-calls';
import type { FamilyProof } from '../../../shared/family/kept-proofs';
import { occasionQuery } from '../../../shared/family/occasions-api';
import { useHomeFunctions } from '../../../shared/family/use-occasions';
import { FamilyLoading, FamilyRefused } from '../../../shared/family/with-function';
import { Waiting } from '../../../shared/page-frame';

type OccasionGuestsProps = { proof: FamilyProof; occasionId: string };

function OccasionGuests({ proof, occasionId }: OccasionGuestsProps) {
  const router = useRouter();
  const t = useTranslations('family.guests');
  const words = useOccasionWords();
  const occasion = useQuery(occasionQuery(proof, occasionId));
  const invites = occasion.data !== undefined && occasionCan(occasion.data.access, 'GUESTS');
  const calls = functionGuests(proof, occasionId);
  const guests = useQuery({ ...guestsQuery(calls), enabled: invites });
  const pull = usePull(() => Promise.all([occasion.refetch(), guests.refetch()]));
  const actions = useGuestActions({
    calls,
    canText: guests.data?.canText ?? false,
    shareText: (link) =>
      t('shareFunctionText', { function: occasion.data ? words.name(occasion.data) : '', link }),
  });

  return (
    <FamilyLoading query={occasion}>
      {occasion.data && invites ? (
        <GuestsScreen
          guests={guests.data}
          header={<OccasionTitle eyebrow={t('title')} occasion={occasion.data} />}
          isFailing={guests.isError}
          isRefreshing={pull.isRefreshing}
          onAdd={() => {
            router.push(calls.sheet());
          }}
          onOpen={actions.open}
          onRefresh={pull.onRefresh}
          onRetry={() => {
            void guests.refetch();
          }}
        />
      ) : (
        <FamilyRefused hint={t('notAllowedHint')} title={t('notAllowed')} />
      )}
    </FamilyLoading>
  );
}

/**
 * A function's households (decision 1121), for the host and a co-host with `GUESTS`, as a palace
 * family's guests are: each its own link sent from this phone, and its pass once it answers.
 */
export default function OccasionGuestsRoute() {
  const occasionWords = useTranslations('occasion');
  const { id } = useLocalSearchParams<{ id: string }>();
  const home = useHomeFunctions();
  const found = home.functions.find((each) => each.id === id);

  if (found) {
    return <OccasionGuests occasionId={id} proof={found.proof} />;
  }

  return home.isReading ? (
    <Waiting>
      <DetailSkeleton />
    </Waiting>
  ) : (
    <FamilyRefused title={occasionWords('notFound')} />
  );
}
