import {
  attempt,
  familyGuestsControllerRemove,
  familyGuestsControllerText,
  type Attempt,
} from '@mela/api-client';
import type { HouseholdView } from '@mela/contracts';
import { confirm, showMenu } from '@mela/native/action-menu';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Share } from 'react-native';
import { useTranslations } from 'use-intl';

import { familyHeaders, familyKeys } from '../../shared/family/family-api';
import type { FamilyProof } from '../../shared/family/kept-proofs';
import { useProblemWords } from '../../shared/problem-words';
import { api } from '../../shared/session';

type GuestActionsArgs = { proof: FamilyProof; bookingId: string; familyName: string };

/**
 * What the host, or a delegate with `GUESTS`, does to a household (doc 22's P2b): send its link
 * from this phone at no cost, have the venue text it once, change it, or take the invitation
 * back. Each change reads the households and the headcount again.
 */
export function useGuestActions({ proof, bookingId, familyName }: GuestActionsArgs) {
  const t = useTranslations('family.guests');
  const words = useTranslations('common');
  const problemWords = useProblemWords();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();
  const headers = familyHeaders(proof.token);

  const run = async (call: () => Promise<Attempt<unknown>>, done: string) => {
    const result = await call();

    if (result.ok) {
      toast.show({ variant: 'success', label: done });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: familyKeys.guests(proof.phone, bookingId) }),
        queryClient.invalidateQueries({ queryKey: familyKeys.booking(proof.phone, bookingId) }),
      ]);
    } else {
      toast.show({ variant: 'danger', label: problemWords(result) });
    }
  };

  /** The household's own link, sent from this phone into WhatsApp, Viber or a message. */
  const send = (household: HouseholdView) => {
    void Share.share({ message: t('shareText', { family: familyName, link: household.link }) });
  };

  const text = (household: HouseholdView) =>
    run(
      () =>
        attempt(() =>
          familyGuestsControllerText({
            client: api,
            path: { bookingId, householdId: household.id },
            headers,
          }),
        ),
      t('textedNow', { name: household.name }),
    );

  const remove = (household: HouseholdView) => {
    confirm({
      title: t('removeAsk', { name: household.name }),
      message: t('removeBody'),
      yes: t('removeYes'),
      no: words('cancel'),
      onYes: () => {
        void run(
          () =>
            attempt(() =>
              familyGuestsControllerRemove({
                client: api,
                path: { bookingId, householdId: household.id },
                headers,
              }),
            ),
          t('removed', { name: household.name }),
        );
      },
    });
  };

  return {
    send,
    /** Everything that may be done to one household, as iOS's action sheet offers it. */
    open: (household: HouseholdView) => {
      const canText = household.phone !== null && household.textedAt === null;

      showMenu({
        title: household.name,
        cancel: words('cancel'),
        actions: [
          {
            label: t('sendLink'),
            onPress: () => {
              send(household);
            },
          },
          ...(canText ? [{ label: t('text'), onPress: () => void text(household) }] : []),
          {
            label: t('change'),
            onPress: () => {
              router.push({
                pathname: '/function/[id]/household',
                params: { id: bookingId, householdId: household.id },
              });
            },
          },
          {
            label: t('removeShort'),
            isDestructive: true,
            onPress: () => {
              remove(household);
            },
          },
        ],
      });
    },
  };
}
