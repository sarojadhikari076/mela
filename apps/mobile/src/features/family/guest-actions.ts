import type { Attempt } from '@mela/api-client';
import type { HouseholdView } from '@mela/contracts';
import { confirm, showMenu } from '@mela/native/action-menu';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Share } from 'react-native';
import { useTranslations } from 'use-intl';

import { addressBookQuery, keepAsContacts } from '../../shared/family/contacts-calls';
import { useFunctionWords } from '../../shared/family/function-words';
import type { GuestsCalls } from '../../shared/family/guests-calls';
import { useProblemWords } from '../../shared/problem-words';

type GuestActionsArgs = {
  calls: GuestsCalls;
  /** The message a household's link is sent in. */
  shareText: (link: string) => string;
  /** Whether Mela texts links for this function: a palace's, on the venue's plan (1121). */
  canText: boolean;
};

/**
 * What the host, or a member with `GUESTS`, does to a household (doc 22's P2b, decision 1121):
 * send its link from this phone at no cost, have the venue text it once, change it, or take the
 * invitation back. Each change reads the households and the headcount again.
 */
export function useGuestActions({ calls, shareText, canText }: GuestActionsArgs) {
  const t = useTranslations('family.guests');
  const contactWords = useTranslations('family.contacts');
  const words = useTranslations('common');
  const digits = useFunctionWords().digits;
  const problemWords = useProblemWords();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();

  const run = async (call: () => Promise<Attempt<unknown>>, done: string) => {
    const result = await call();

    if (result.ok) {
      toast.show({ variant: 'success', label: done });
      await Promise.all(calls.keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    } else {
      toast.show({ variant: 'danger', label: problemWords(result) });
    }
  };

  /** The household's own link, sent from this phone into WhatsApp, Viber or a message. */
  const send = (household: HouseholdView) => {
    void Share.share({ message: shareText(household.link) });
  };

  const remove = (household: HouseholdView) => {
    confirm({
      title: t('removeAsk', { name: household.name }),
      message: t('removeBody'),
      yes: t('removeYes'),
      no: words('cancel'),
      onYes: () => {
        void run(() => calls.remove(household.id), t('removed', { name: household.name }));
      },
    });
  };

  /** The households kept as the account's contacts (decision 1127), with how many were new. */
  const keep = async () => {
    const result = await keepAsContacts(calls.occasionId);

    if (!result.ok) {
      toast.show({ variant: 'danger', label: problemWords(result) });
      return;
    }

    toast.show({
      variant: 'success',
      label: contactWords('kept', { count: result.kept, shown: digits(String(result.kept)) }),
    });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: addressBookQuery.queryKey }),
      ...calls.keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    ]);
  };

  return {
    send,
    keep,
    fromContacts: () => {
      router.push(calls.contactsSheet);
    },
    /** Everything that may be done to one household, as iOS's action sheet offers it. */
    open: (household: HouseholdView) => {
      const textsIt = canText && household.phone !== null && household.textedAt === null;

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
          ...(textsIt
            ? [
                {
                  label: t('text'),
                  onPress: () =>
                    void run(
                      () => calls.text(household.id),
                      t('textedNow', { name: household.name }),
                    ),
                },
              ]
            : []),
          {
            label: t('change'),
            onPress: () => {
              router.push(calls.sheet(household.id));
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
