import { activeMembership, includesLine } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'use-intl';

import { auth, ME_QUERY, useCurrentSession } from './session';

/**
 * The organisation the account works in, by the dashboard's rule (`activeMembership`), and
 * whether it runs a venue, which decides the palace's tabs. Null until the API has answered.
 */
export function useActiveOrganisation() {
  const { user } = useCurrentSession();
  const organisation = user ? (activeMembership(user) ?? null) : null;

  return {
    organisation,
    isVenue: organisation !== null && includesLine(organisation.offers, 'venue'),
  };
}

/**
 * Makes another of the account's organisations the active one, as the dashboard's switcher does
 * (decision 989). Every answer is keyed by organisation, so nothing of the last one shows.
 */
export function useSwitchOrganisation() {
  const t = useTranslations('organisations');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (organizationId: string) => {
      const { error } = await auth.organization.setActive({ organizationId });

      if (error) {
        throw new Error(error.message ?? error.statusText);
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ME_QUERY }),
    onError: () => {
      toast.show({ variant: 'danger', label: t('switchFailed') });
    },
  });
}
