import { attempt } from '@mela/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useToast } from 'heroui-native';

import { confirm, type MenuAction } from '../../shared/action-menu';
import { useProblem } from '../../shared/problem';

import { ACTIONS, type ConsoleAction } from './console-actions';
import { CALLS } from './console-calls';
import { CONSOLE_KEY } from './console-queries';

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
  async function run(action: ConsoleAction, id: string, subject: string, reason = '') {
    const copy = ACTIONS[action];
    const result = await attempt(() => CALLS[action](id, reason));

    if (!result.ok) {
      return sayProblem(result);
    }

    await queryClient.invalidateQueries({ queryKey: CONSOLE_KEY });
    toast.show({ variant: 'success', label: copy.done(subject) });

    return null;
  }

  function start(action: ConsoleAction, id: string, subject: string) {
    const copy = ACTIONS[action];

    if (copy.reason) {
      router.push({ pathname: '/console-reason', params: { action, id, subject } });
      return;
    }

    confirm({
      title: copy.title(subject),
      message: copy.body,
      yes: copy.confirm,
      no: 'Not now',
      isDestructive: copy.isDestructive,
      onYes: () => {
        void run(action, id, subject).then((problem) => {
          if (problem !== null) {
            toast.show({ variant: 'danger', label: problem });
          }
        });
      },
    });
  }

  /** The action as a line in a row's menu, red where it can't be taken back. */
  const item = (action: ConsoleAction, id: string, subject: string): MenuAction => ({
    label: ACTIONS[action].label,
    isDestructive: ACTIONS[action].isDestructive,
    onPress: () => {
      start(action, id, subject);
    },
  });

  return { start, run, item };
}
