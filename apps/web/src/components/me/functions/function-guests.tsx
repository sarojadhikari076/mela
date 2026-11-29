'use client';

import { occasionCan, type Occasion } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { GuestList, useGuests } from './family-guests';
import { useFunctionWords } from './function-words';
import { functionGuests } from './guests-calls';
import { SendInvitations } from './send-invitations';
import { ShareInvitation } from './share-invitation';

export type FunctionGuestsProps = { occasion: Occasion };

/**
 * A function's guests (decision 1121, ADR 0015), for the host and a co-host with GUESTS: the list,
 * sending every household its own invitation, and the public invitation to share anywhere.
 */
export function FunctionGuests({ occasion }: FunctionGuestsProps) {
  const t = useTranslations('family.guests');
  const words = useFunctionWords();
  const calls = useMemo(() => functionGuests(occasion.id), [occasion.id]);
  const guests = useGuests(occasion.id, calls);
  const households = guests.data?.households ?? [];

  if (!occasionCan(occasion.access, 'GUESTS')) {
    return null;
  }

  return (
    <>
      <GuestList
        calls={calls}
        guests={guests}
        occasionId={occasion.id}
        shareText={(link) => t('shareFunctionText', { function: words.name(occasion), link })}
      />
      {households.length > 0 && occasion.status === 'PLANNING' && (
        <SendInvitations households={households} occasionId={occasion.id} onSent={guests.reload} />
      )}
      {occasion.status === 'PLANNING' && <ShareInvitation occasion={occasion} />}
    </>
  );
}
