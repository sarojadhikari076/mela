import { attempt } from '@mela/api-client';
import { confirm } from '@mela/native/action-menu';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { useProblem } from '../../shared/problem';

import { setupKey } from './setup-queries';

type ApiCall = Parameters<typeof attempt>[0];

type CallOptions = {
  /** A toast once it's made, unless the screen says it another way. */
  done?: string;
  /** Closes the sheet it was sent from once it's made. */
  closes?: boolean;
  /** Says a problem as a toast, for a change made from a list rather than a form. */
  isLoud?: boolean;
};

type RemoveArgs = {
  title: string;
  body: string;
  yes: string;
  request: ApiCall;
  done: string;
  /** From a sheet, which closes once it's gone; from a list, which stays. */
  closes?: boolean;
};

/**
 * A change to an event's setup (decision 1023): sent, the event's setup and the event itself read
 * again (its readiness, its tickets on the event page), a toast, and the sheet closed; or why not,
 * for the form to show. Removing asks first.
 */
export function useSetupCall(organizationId: string, eventId: string) {
  const words = useTranslations('eventSetup');
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const router = useRouter();
  const { toast } = useToast();

  const call = async (request: ApiCall, options: CallOptions = {}): Promise<string | null> => {
    const result = await attempt(request);

    if (!result.ok) {
      const problem = sayProblem(result);

      if (options.isLoud === true) {
        toast.show({ variant: 'danger', label: problem });
      }

      return problem;
    }

    await Promise.all([
      queryClient.invalidateQueries({ queryKey: setupKey(organizationId, eventId) }),
      queryClient.invalidateQueries({ queryKey: ['events', organizationId] }),
    ]);

    if (options.done !== undefined) {
      toast.show({ variant: 'success', label: options.done });
    }

    if (options.closes === true) {
      router.back();
    }

    return null;
  };

  return {
    call,
    remove: ({ title, body, yes, request, done, closes = false }: RemoveArgs) => {
      confirm({
        title,
        message: body,
        yes,
        no: words('keep'),
        onYes: () => {
          void call(request, { done, closes, isLoud: true });
        },
      });
    },
  };
}
