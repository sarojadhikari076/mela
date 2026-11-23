import {
  myPreferencesControllerRead,
  myPreferencesControllerUpdate,
  type ApiClient,
} from '@mela/api-client';
import type { AnyPushKind, NotificationKind, Preferences } from '@mela/contracts';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from 'heroui-native';

/**
 * The account's own choices (decisions 845, 846, 1001 and 1050), the dashboard's Account ›
 * Preferences and Notifications, which both apps' Notifications switch: one account, so a push
 * turned off on one phone is off on every phone.
 */
export function preferencesQueryOf(api: ApiClient) {
  return queryOptions({
    queryKey: ['preferences'] as const,
    queryFn: async (): Promise<Preferences> =>
      (await myPreferencesControllerRead({ client: api, throwOnError: true })).data,
  });
}

/** One switch: a push's, in either app, or an email's to the team. */
export type PreferenceChange =
  | { group: 'pushes'; kind: AnyPushKind; on: boolean }
  | { group: 'emails'; kind: NotificationKind; on: boolean };

/**
 * One switch at a time, shown at once and put back, with `failed` said, if the API doesn't take
 * it.
 */
export function useChangePreference(api: ApiClient, failed: string) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { queryKey } = preferencesQueryOf(api);

  return useMutation({
    mutationFn: async ({ group, kind, on }: PreferenceChange) =>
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

      toast.show({ variant: 'danger', label: failed });
    },
  });
}
