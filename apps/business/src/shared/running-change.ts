import { attempt } from '@mela/api-client';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { runningKey } from './event-running';
import { useProblem, type Failure } from './problem';

type Request = Parameters<typeof attempt<unknown>>[0];

/** What a confirmation says: what happens, and the two answers. */
export type Asking = { title: string; body: string; confirm: string; cancel: string };

/** Asks before something that can't be taken back, the destructive answer in red. */
export function ask({ title, body, confirm, cancel }: Asking, onYes: () => void) {
  Alert.alert(title, body, [
    { text: cancel, style: 'cancel' },
    { text: confirm, style: 'destructive', onPress: onYes },
  ]);
}

/**
 * A change to how an event is run, from one of its sheets: a gate, someone on the team, a guest,
 * what a seller holds. Once it lands the event's running is read again, a toast says so and the
 * sheet closes; a refusal comes back in the account's words, or in `words` for a status the sheet
 * says itself, such as someone else's change.
 */
export function useRunningChange(organizationId: string, eventId: string) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);

  async function send(
    request: Request,
    done: string,
    words?: (failure: Failure) => string | undefined,
  ): Promise<string | null> {
    setIsBusy(true);
    const result = await attempt(request);

    setIsBusy(false);

    if (!result.ok) {
      return words?.(result) ?? sayProblem(result);
    }

    await queryClient.invalidateQueries({ queryKey: runningKey(organizationId, eventId) });
    toast.show({ variant: 'success', label: done });

    if (router.canGoBack()) {
      router.back();
    }

    return null;
  }

  return {
    isBusy,
    send,
    /** The same, for a button rather than a form: a refusal is said in a toast. */
    act: async (request: Request, done: string) => {
      const problem = await send(request, done);

      if (problem !== null) {
        toast.show({ variant: 'danger', label: problem });
      }
    },
  };
}
