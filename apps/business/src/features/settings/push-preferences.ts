import { myPreferencesControllerRead, myPreferencesControllerUpdate } from '@mela/api-client';
import type { NotificationKind, Preferences, PushKind } from '@mela/contracts';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from 'heroui-native';
import { useTranslations } from 'use-intl';

import { api } from '../../shared/session';

/** The account's own choices, the dashboard's Account › Preferences and Notifications (845, 846). */
export const preferencesQuery = queryOptions({
  queryKey: ['preferences'] as const,
  queryFn: async (): Promise<Preferences> =>
    (await myPreferencesControllerRead({ client: api, throwOnError: true })).data,
});

type Change =
  | { group: 'pushes'; kind: PushKind; on: boolean }
  | { group: 'emails'; kind: NotificationKind; on: boolean };

/**
 * One switch at a time, a push's or an email's, shown at once and put back with a message if the
 * API doesn't take it.
 */
export function useChangePreference() {
  const t = useTranslations('settings.pushes');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { queryKey } = preferencesQuery;

  return useMutation({
    mutationFn: async ({ group, kind, on }: Change) =>
      (
        await myPreferencesControllerUpdate({
          client: api,
          body: { [group]: { [kind]: on } },
          throwOnError: true,
        })
      ).data,
    onMutate: async ({ group, kind, on }) => {
      await queryClient.cancelQueries({ queryKey });
      const before = queryClient.getQueryData(queryKey);

      if (before) {
        queryClient.setQueryData(queryKey, {
          ...before,
          [group]: { ...before[group], [kind]: on },
        });
      }

      return { before };
    },
    onSuccess: (preferences) => {
      queryClient.setQueryData(queryKey, preferences);
    },
    onError: (_error, _change, saved) => {
      if (saved?.before) {
        queryClient.setQueryData(queryKey, saved.before);
      }

      toast.show({ variant: 'danger', label: t('failed') });
    },
  });
}
