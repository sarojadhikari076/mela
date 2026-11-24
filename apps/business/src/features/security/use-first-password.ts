import { attempt, myPasswordControllerSet } from '@mela/api-client';
import { signInMethodNeededOf, type SignInMethodNeeded } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { useProblem, type Failure } from '../../shared/problem';
import { api, ME_QUERY } from '../../shared/session';

import { securityKey } from './security-queries';

/**
 * Decision 1058's step, for a sheet that can meet `SIGN_IN_METHOD_NEEDED`: `meets` reads a refusal
 * and holds the step open; `send` sets the password and, once it is set, carries on.
 */
export function useFirstPassword(carryOn: () => void) {
  const t = useTranslations('security.firstPassword');
  const sayProblem = useProblem();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [needed, setNeeded] = useState<SignInMethodNeeded | null>(null);

  return {
    needed,
    /** Whether the refusal was this one, which the sheet then shows instead of its form. */
    meets: (failure: Failure): boolean => {
      const found = signInMethodNeededOf(failure);

      setNeeded(found);

      return found !== null;
    },
    send: async (password: string): Promise<string | null> => {
      const result = await attempt(() =>
        myPasswordControllerSet({ client: api, body: { password } }),
      );

      if (!result.ok) {
        return sayProblem(result);
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: securityKey }),
        queryClient.invalidateQueries({ queryKey: ME_QUERY }),
      ]);
      toast.show({ variant: 'success', label: t('saved') });
      setNeeded(null);
      carryOn();

      return null;
    },
  };
}
