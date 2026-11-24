import {
  attempt,
  platformDiscoveryControllerMergeArtist,
  platformDiscoveryControllerMergeVenue,
} from '@mela/api-client';
import type { MergeCandidate } from '@mela/contracts';
import { formatPlural } from '@mela/i18n';
import { confirm } from '@mela/native/action-menu';
import { useToast } from '@mela/native/toast';
import { ListSearch } from '@mela/native/ui/paged-list';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Button } from 'heroui-native';
import { useState } from 'react';

import { CONSOLE_KEY } from '../features/console/console-queries';
import { candidatesQuery, type MergeKind } from '../features/console/platform-queries';
import { useProblem } from '../shared/problem';
import { api, useCurrentSession } from '../shared/session';
import { useSettled } from '../shared/use-settled';

const SEARCH_DELAY_MS = 300;

type PickProps = {
  title: string;
  kind: MergeKind;
  chosen: MergeCandidate | null;
  onChoose: (candidate: MergeCandidate | null) => void;
};

/** One side of a merge: found by name, chosen with a tap, and changed by tapping it again. */
function Pick({ title, kind, chosen, onChoose }: PickProps) {
  const [search, setSearch] = useState('');
  const q = useSettled(search.trim(), SEARCH_DELAY_MS);
  const found = useQuery(candidatesQuery(kind, q));

  return (
    <Section title={title}>
      {chosen === null ? (
        <>
          <ListSearch label={`Search ${kind}s`} onChange={setSearch} value={search} />
          {(found.data?.items.length ?? 0) > 0 && (
            <ListCard look="inset">
              {found.data?.items.map((candidate) => (
                <ListRow
                  key={candidate.id}
                  onPress={() => {
                    onChoose(candidate);
                  }}
                  pressOpens="action"
                  subtitle={candidate.detail}
                  title={candidate.name}
                  valueDetail={formatPlural(candidate.eventCount, 'event')}
                />
              ))}
            </ListCard>
          )}
        </>
      ) : (
        <ListCard look="inset">
          <ListRow
            onPress={() => {
              onChoose(null);
            }}
            pressOpens="action"
            subtitle={chosen.detail}
            title={chosen.name}
            valueDetail="Change"
          />
        </ListCard>
      )}
    </Section>
  );
}

/**
 * Duplicate artists or venues merged (decision 1032): the duplicate, then the one to keep, each
 * found by name. Every event moves to the one kept, and the old page forwards there.
 */
export default function ConsoleMergeRoute() {
  const { kind } = useLocalSearchParams<{ kind: MergeKind }>();
  const { user } = useCurrentSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const [duplicate, setDuplicate] = useState<MergeCandidate | null>(null);
  const [keep, setKeep] = useState<MergeCandidate | null>(null);
  const isReady = duplicate !== null && keep !== null && duplicate.id !== keep.id;

  const merge = (from: MergeCandidate, into: MergeCandidate) => {
    confirm({
      title: `Merge ${from.name} into ${into.name}?`,
      message: `Its ${formatPlural(from.eventCount, 'event')} move to ${into.name}, and its page forwards there. This can’t be undone.`,
      yes: 'Merge',
      no: 'Not now',
      onYes: () => {
        const call =
          kind === 'artist'
            ? platformDiscoveryControllerMergeArtist
            : platformDiscoveryControllerMergeVenue;

        void attempt(() =>
          call({ client: api, path: { id: from.id }, body: { intoId: into.id } }),
        ).then(async (result) => {
          if (!result.ok) {
            toast.show({ variant: 'danger', label: sayProblem(result) });
            return;
          }

          await queryClient.invalidateQueries({ queryKey: CONSOLE_KEY });
          toast.show({ variant: 'success', label: `Merged ${from.name} into ${into.name}` });
          setDuplicate(null);
          setKeep(null);
        });
      },
    });
  };

  return (
    <>
      <Stack.Screen options={{ title: kind === 'artist' ? 'Merge artists' : 'Merge venues' }} />
      <SettingsPage>
        <Pick
          chosen={duplicate}
          kind={kind}
          onChoose={setDuplicate}
          title={`The duplicate ${kind}`}
        />
        <Pick chosen={keep} kind={kind} onChoose={setKeep} title={`The ${kind} to keep`} />
        {user?.platformRole === 'ADMIN' && (
          <Button
            isDisabled={!isReady}
            onPress={() => {
              if (duplicate !== null && keep !== null) {
                merge(duplicate, keep);
              }
            }}
            variant="danger"
          >
            {`Merge into the ${kind} to keep`}
          </Button>
        )}
      </SettingsPage>
    </>
  );
}
