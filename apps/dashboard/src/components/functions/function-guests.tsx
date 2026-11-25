'use client';

import { occasionCan, type Occasion } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { GuestList } from './family-guests';
import { FUNCTION_CARD } from './function-card-class';
import { useFunctionWords } from './function-words';
import { functionGuests } from './guests-calls';

export type FunctionGuestsProps = { occasion: Occasion };

/**
 * A function's guests on its own page (decision 1121), for the host and a co-host with GUESTS:
 * the family page's list, on the function's routes, so a function at home invites households and
 * gives them passes as a palace's family does.
 */
export function FunctionGuests({ occasion }: FunctionGuestsProps) {
  const t = useTranslations('family.guests');
  const words = useFunctionWords();
  const calls = useMemo(() => functionGuests(occasion.id), [occasion.id]);

  if (!occasionCan(occasion.access, 'GUESTS')) {
    return null;
  }

  return (
    <GuestList
      calls={calls}
      occasionId={occasion.id}
      className={FUNCTION_CARD}
      shareText={(link) => t('shareFunctionText', { function: words.name(occasion), link })}
    />
  );
}
