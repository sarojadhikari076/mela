import { householdSchema, type HouseholdInput } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Share } from 'react-native';
import { useTranslations } from 'use-intl';

import { guestsQuery, type GuestsCalls } from '../../shared/family/guests-calls';
import { useProblemWords } from '../../shared/problem-words';

import { HouseholdForm } from './household-form';

export type HouseholdSaverProps = {
  calls: GuestsCalls;
  /** The invitation being changed; none for a new one. */
  householdId?: string;
  /** The message a new household's link is sent in. */
  shareText: (link: string) => string;
};

/**
 * Inviting a household, or changing an invitation, for any function (decisions 1121): saved
 * through the calls it is given, the guest list read again, and a new household's link sent from
 * this phone the moment it's saved, as the web's list offers it.
 */
export function HouseholdSaver({ calls, householdId, shareText }: HouseholdSaverProps) {
  const t = useTranslations('family.guests');
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const problemWords = useProblemWords();
  const guests = useQuery(guestsQuery(calls));
  const household = guests.data?.households.find(({ id }) => id === householdId);

  if (guests.data === undefined || (householdId !== undefined && household === undefined)) {
    return null;
  }

  const save = async (body: HouseholdInput) => {
    const result = await (household ? calls.change(household.id, body) : calls.add(body));

    if (!result.ok) {
      return problemWords(result);
    }

    const saved = householdSchema.parse(result.data);

    await Promise.all(calls.keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));

    if (household === undefined) {
      await Share.share({ message: shareText(saved.link) });
    }

    toast.show({
      variant: 'success',
      label: household ? t('saved') : t('added', { name: saved.name }),
    });
    router.back();

    return null;
  };

  return <HouseholdForm asksPhone={guests.data.canText} household={household} onSave={save} />;
}
