import { occasionCan } from '@mela/contracts';
import { usePull } from '@mela/native/pull';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { useGuestActions } from '../../../features/family/guest-actions';
import { GuestsScreen } from '../../../features/family/guests-screen';
import { OccasionTitle } from '../../../features/occasion/occasion-title';
import { functionGuests, guestsQuery } from '../../../shared/family/guests-calls';
import { useOccasionWords } from '../../../shared/family/occasion-words';
import { occasionQuery } from '../../../shared/family/occasions-api';
import { useAccessIn } from '../../../shared/family/use-family';
import { useHomeFunctions } from '../../../shared/family/use-occasions';
import {
  FamilyLoading,
  FamilyRefused,
  FunctionNotOpen,
} from '../../../shared/family/with-function';

type OccasionGuestsProps = { occasionId: string };

function OccasionGuests({ occasionId }: OccasionGuestsProps) {
  const router = useRouter();
  const t = useTranslations('family.guests');
  const words = useOccasionWords();
  const occasion = useQuery(occasionQuery(occasionId));
  const invites = occasion.data !== undefined && occasionCan(occasion.data.access, 'GUESTS');
  const calls = functionGuests(occasionId);
  const guests = useQuery({ ...guestsQuery(calls), enabled: invites });
  const pull = usePull(() => Promise.all([occasion.refetch(), guests.refetch()]));
  const actions = useGuestActions({
    calls,
    functionName: occasion.data ? words.name(occasion.data) : '',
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
          isSending={actions.isSending}
          onAdd={() => {
            router.push(calls.sheet());
          }}
          onFromContacts={actions.fromContacts}
          onKeep={() => void actions.keep()}
          onOpen={actions.open}
          onRefresh={pull.onRefresh}
          onRetry={() => {
            void guests.refetch();
          }}
          onSend={actions.sendAll}
          onShare={actions.shareInvitation}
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
  const { id } = useLocalSearchParams<{ id: string }>();
  const access = useAccessIn(useHomeFunctions(), id);

  return access === 'found' ? (
    <OccasionGuests occasionId={id} />
  ) : (
    <FunctionNotOpen access={access} retryTo={{ pathname: '/occasion/[id]', params: { id } }} />
  );
}
