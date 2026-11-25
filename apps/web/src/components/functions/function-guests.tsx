'use client';

import { occasionCan, type Occasion } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { GuestList } from '../family/family-guests';
import { functionGuests } from '../family/guests-calls';

import { useFunctionWords } from './function-words';

export type FunctionGuestsProps = { occasion: Occasion; token: string };

/**
 * A function's guests on its own page (decision 1121), for the host and a co-host with GUESTS:
 * the family page's list, on the function's routes, so a function at home invites households and
 * gives them passes as a palace's family does.
 */
export function FunctionGuests({ occasion, token }: FunctionGuestsProps) {
  const t = useTranslations('family.guests');
  const words = useFunctionWords();
  const calls = useMemo(() => functionGuests(occasion.id, token), [occasion.id, token]);

  if (!occasionCan(occasion.access, 'GUESTS')) {
    return null;
  }

  return (
    <GuestList
      calls={calls}
      className="flex flex-col gap-4 rounded-2xl border border-separator bg-surface p-5 text-surface-foreground sm:p-6"
      shareText={(link) => t('shareFunctionText', { function: words.name(occasion), link })}
    />
  );
}
