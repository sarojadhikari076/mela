import { accountControllerListContacts, meControllerUpdate } from '@mela/api-client';
import { accountContactListSchema, type CurrentUser, type Language } from '@mela/contracts';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';

import { api, ME_QUERY } from '../../shared/session';

/** The emails and mobiles the account reaches orders through (decision 1033). */
export const contactsQuery = queryOptions({
  queryKey: ['account', 'contacts'],
  queryFn: async () => {
    const { data } = await accountControllerListContacts({ client: api, throwOnError: true });

    return accountContactListSchema.parse(data).items;
  },
});

/**
 * The account's language (decision 442): the app reads in it at once, and goes back to the last
 * if the API doesn't take it, which `onFailed` says.
 */
export function useChooseLanguage(onFailed: () => void): (language: Language) => void {
  const queryClient = useQueryClient();
  const { mutate } = useMutation({
    mutationFn: (language: Language) =>
      meControllerUpdate({ client: api, body: { language }, throwOnError: true }),
    onMutate: (language) => {
      const before = queryClient.getQueryData<CurrentUser>(ME_QUERY);

      queryClient.setQueryData<CurrentUser>(ME_QUERY, (user) => user && { ...user, language });

      return { before };
    },
    onError: (_error, _language, kept) => {
      queryClient.setQueryData(ME_QUERY, kept?.before);
      onFailed();
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ME_QUERY }),
  });

  return mutate;
}
