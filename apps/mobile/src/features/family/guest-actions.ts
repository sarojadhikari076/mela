import type { Attempt } from '@mela/api-client';
import type { HouseholdView } from '@mela/contracts';
import { confirm, showMenu } from '@mela/native/action-menu';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Share } from 'react-native';
import { useTranslations } from 'use-intl';

import { addressBookQuery, keepAsContacts } from '../../shared/contacts-calls';
import { useFunctionWords } from '../../shared/family/function-words';
import type { GuestsCalls } from '../../shared/family/guests-calls';
import { useProblemWords } from '../../shared/problem-words';

import { useInvitationSends } from './invitation-sends';

type GuestActionsArgs = {
  calls: GuestsCalls;
  /** The message a household's link is sent in. */
  shareText: (link: string) => string;
  /** The function's name, as its public invitation's message says it. */
  functionName: string;
};

/**
 * What the host, or a member with `GUESTS`, does to the guests (doc 22's P2b, decisions 1121 and
 * 1131): send every invitation, or one, by Mela; share a household's link from this phone or the
 * function's public invitation; change one, or take it back; keep them as contacts. Each change
 * reads the households and the headcount again.
 */
export function useGuestActions({ calls, shareText, functionName }: GuestActionsArgs) {
  const t = useTranslations('family.guests');
  const contactWords = useTranslations('contacts');
  const words = useTranslations('common');
  const digits = useFunctionWords().digits;
  const problemWords = useProblemWords();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();

  const readAgain = () =>
    Promise.all(calls.keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  const { deliver, shareInvitation, isSending } = useInvitationSends({
    calls,
    functionName,
    readAgain,
  });

  const run = async (call: () => Promise<Attempt<unknown>>, done: string) => {
    const result = await call();

    if (result.ok) {
      toast.show({ variant: 'success', label: done });
      await readAgain();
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
      readAgain(),
    ]);
  };

  return {
    send,
    keep,
    isSending,
    sendAll: () => void deliver(),
    shareInvitation: () => void shareInvitation(),
    fromContacts: () => {
      router.push(calls.contactsSheet);
    },
    /** Everything that may be done to one household, as iOS's action sheet offers it. */
    open: (household: HouseholdView) => {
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
          // Mela sends only to a household it can reach (decision 1133).
          ...(household.reachable
            ? [
                {
                  label: household.sent === null ? t('sendOne') : t('sendAgain'),
                  onPress: () => void deliver([household.id]),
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
