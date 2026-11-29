import { DELIVERY_CHECKS_MS } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useState } from 'react';
import { Share } from 'react-native';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';
import type { GuestsCalls } from '../../shared/family/guests-calls';
import { inviteLink, sendInvitations } from '../../shared/family/invitations-calls';
import { useProblemWords } from '../../shared/problem-words';

type InvitationSendsArgs = {
  calls: GuestsCalls;
  /** The function's name, as its public invitation's message says it. */
  functionName: string;
  /** Reads the households and the headcount again. */
  readAgain: () => Promise<unknown>;
};

/**
 * The guest list's two ways out (ADR 0015): Mela sends the invitations, and the family shares the
 * function's public invitation anywhere. Delivery runs in the worker, so the list is read again
 * as each is likely sent.
 */
export function useInvitationSends({ calls, functionName, readAgain }: InvitationSendsArgs) {
  const t = useTranslations('family.guests');
  const digits = useFunctionWords().digits;
  const problemWords = useProblemWords();
  const { toast } = useToast();
  const [isSending, setSending] = useState(false);

  /**
   * Sends the invitations (decision 1131), every one not sent yet or one household's: Mela finds
   * each guest's Mela app, else emails, else texts. Says how many are on their way, and how many
   * have no mobile or address, whose links the family sends itself.
   */
  const deliver = async (householdIds?: string[]) => {
    setSending(true);

    const result = await sendInvitations(calls.occasionId, householdIds);

    setSending(false);

    if (!result.ok) {
      toast.show({ variant: 'danger', label: problemWords(result) });
      return;
    }

    toast.show({
      variant: 'success',
      label: t('sending', { queued: result.queued, shownQueued: digits(String(result.queued)) }),
    });

    if (result.unreachable > 0) {
      toast.show({
        variant: 'default',
        label: t('unreachable', {
          count: result.unreachable,
          shown: digits(String(result.unreachable)),
        }),
      });
    }

    await readAgain();

    for (const after of DELIVERY_CHECKS_MS) {
      setTimeout(() => void readAgain(), after);
    }
  };

  /** The function's public invitation, into WhatsApp, Viber, Messenger or a post (1132). */
  const shareInvitation = async () => {
    const result = await inviteLink(calls.occasionId);

    if (!result.ok) {
      toast.show({ variant: 'danger', label: t('shareFailed') });
      return;
    }

    await Share.share({
      message: t('shareMessage', { function: functionName, link: result.url }),
    });
  };

  return { isSending, deliver, shareInvitation };
}
