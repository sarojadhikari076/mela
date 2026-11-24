import { attempt } from '@mela/api-client';
import { confirm, type MenuAction } from '@mela/native/action-menu';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';

import { useProblem } from '../../shared/problem';

import { ACTIONS, type ConsoleAction } from './console-actions';
import { CALLS } from './console-calls';
import { CONSOLE_KEY } from './console-queries';

/**
 * What an action is done to: its id, the words that name it in a question ("Dhun Live", "Rs 500
 * to Dhun Live"), and anything else the call needs, such as which fee override of an organisation.
 */
export type Target = { id: string; subject: string; value?: string };

/**
 * Doing a console action (decision 1029): one that needs a reason or a reference opens the sheet
 * that asks for it; one that doesn't asks a plain yes, as iOS asks, then does it. Either way the
 * console's every list and count is read again, and what happened is said.
 */
export function useConsoleAction() {
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();

  /** Does it, and says it's done; null then, else what went wrong. */
  async function run(action: ConsoleAction, target: Target, reason = '') {
    const copy = ACTIONS[action];
    const result = await attempt(() => CALLS[action](target.id, reason, target.value ?? ''));

    if (!result.ok) {
      return sayProblem(result);
    }

    await queryClient.invalidateQueries({ queryKey: CONSOLE_KEY });
    toast.show({ variant: 'success', label: copy.done(target.subject) });

    return null;
  }

  function start(action: ConsoleAction, target: Target) {
    const copy = ACTIONS[action];

    if (copy.reason) {
      router.push({
        pathname: '/console-reason',
        params: { action, id: target.id, subject: target.subject, value: target.value ?? '' },
      });
      return;
    }

    confirm({
      title: copy.title(target.subject),
      message: copy.body,
      yes: copy.confirm,
      no: 'Not now',
      isDestructive: copy.isDestructive,
      onYes: () => {
        void run(action, target).then((problem) => {
          if (problem !== null) {
            toast.show({ variant: 'danger', label: problem });
          }
        });
      },
    });
  }

  /** The action as a line in a row's menu, red where it can't be taken back. */
  const item = (action: ConsoleAction, target: Target): MenuAction => ({
    label: ACTIONS[action].label,
    isDestructive: ACTIONS[action].isDestructive,
    onPress: () => {
      start(action, target);
    },
  });

  return { start, run, item };
}
