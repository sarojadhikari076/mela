'use client';

import { ArrowsOppositeToDots } from '@gravity-ui/icons';
import { toast } from '@heroui/react';
import {
  attempt,
  platformDiscoveryControllerArtists,
  platformDiscoveryControllerMergeArtist,
  platformDiscoveryControllerMergeVenue,
  platformDiscoveryControllerVenues,
} from '@mela/api-client';
import { PendingButton, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../../lib/browser/browser-api';
import { useProblem } from '../../../lib/browser/use-problem';
import { SearchOrCreate, type SearchOption } from '../../../shared/forms/search-or-create';

export type MergeDuplicatesProps = { kind: 'artist' | 'venue'; canEdit: boolean };

type Picked = { option: SearchOption | null; text: string };

const NOTHING: Picked = { option: null, text: '' };

/**
 * Folds a duplicate artist or venue into the one to keep (decision 533): its events move across,
 * and its page forwards to the other's, so no link breaks.
 */
export function MergeDuplicates({ kind, canEdit }: MergeDuplicatesProps) {
  const router = useRouter();
  const sayProblem = useProblem();
  const [duplicate, setDuplicate] = useState<Picked>(NOTHING);
  const [keep, setKeep] = useState<Picked>(NOTHING);
  const [isMerging, setIsMerging] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const noun = kind === 'artist' ? 'artist' : 'venue';

  const search = async (q: string): Promise<SearchOption[]> => {
    const read =
      kind === 'artist' ? platformDiscoveryControllerArtists : platformDiscoveryControllerVenues;
    const { data } = await read({ client: browserApi, query: { q } });

    return (data?.items ?? []).map(({ id, name, detail, eventCount }) => ({
      id,
      name,
      detail: [detail, `${String(eventCount)} ${eventCount === 1 ? 'event' : 'events'}`]
        .filter(Boolean)
        .join(' · '),
    }));
  };

  async function merge(id: string, intoId: string) {
    setIsMerging(true);
    setProblem(null);

    const send =
      kind === 'artist'
        ? platformDiscoveryControllerMergeArtist
        : platformDiscoveryControllerMergeVenue;
    const result = await attempt(() =>
      send({ client: browserApi, path: { id }, body: { intoId } }),
    );

    setIsMerging(false);

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    toast.success(`Merged ${duplicate.text} into ${keep.text}`);
    setDuplicate(NOTHING);
    setKeep(NOTHING);
    router.refresh();
  }

  const picker = (label: string, picked: Picked, set: (next: Picked) => void) => (
    <SearchOrCreate
      emptyText="Nothing by that name"
      isDisabled={!canEdit}
      label={label}
      search={search}
      text={picked.text}
      onPick={(option) => {
        set({ option, text: option.name });
      }}
      onTextChange={(text) => {
        set({ option: null, text });
      }}
    />
  );

  const ready = duplicate.option && keep.option && duplicate.option.id !== keep.option.id;

  return (
    <div className="flex flex-col gap-4">
      {problem && <Problem message={problem} />}
      {picker(`The duplicate ${noun}`, duplicate, setDuplicate)}
      {picker(`The ${noun} to keep`, keep, setKeep)}
      {canEdit && (
        <PendingButton
          className="self-start"
          icon={ArrowsOppositeToDots}
          isDisabled={!ready}
          isPending={isMerging}
          variant="danger"
          onPress={() => {
            if (duplicate.option && keep.option) {
              void merge(duplicate.option.id, keep.option.id);
            }
          }}
        >
          {`Merge into the ${noun} to keep`}
        </PendingButton>
      )}
    </div>
  );
}
