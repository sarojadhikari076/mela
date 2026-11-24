import { organizationsControllerUpdate, attempt } from '@mela/api-client';
import { roleCan } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useTranslations } from 'use-intl';

import { GeneralScreen } from '../features/organisation/general-screen';
import { hasEventsToComeQuery } from '../features/organisation/organisation-query';
import { WEB_URL } from '../lib/config';
import { useActiveOrganisation } from '../shared/organisations';
import { useProblem } from '../shared/problem';
import { api, ME_QUERY } from '../shared/session';

const PAGE_HOST = new URL(WEB_URL).host;

/** Settings › Organisation › General (decision 1019): saved on the API, the account read again. */
export default function OrganisationGeneralRoute() {
  const t = useTranslations('orgGeneral');
  const pages = useTranslations('orgPages');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const { organisation } = useActiveOrganisation();
  const canEdit = organisation !== null && roleCan(organisation.role, 'write', 'Organization');
  const toCome = useQuery({
    ...hasEventsToComeQuery(organisation?.id ?? ''),
    enabled: canEdit,
  });

  if (organisation === null) {
    return null;
  }

  return (
    <>
      <Stack.Screen options={{ title: pages('general') }} />
      <GeneralScreen
        canEdit={canEdit}
        isTicketsLocked={toCome.data === true}
        onSave={async (changed) => {
          const result = await attempt(() =>
            organizationsControllerUpdate({
              client: api,
              path: { orgId: organisation.id },
              body: changed,
            }),
          );

          if (!result.ok) {
            return result.code === 'TICKETS_STILL_SELLING'
              ? { ticketsStillSelling: true }
              : { message: sayProblem(result) };
          }

          await queryClient.invalidateQueries({ queryKey: ME_QUERY });
          toast.show({ variant: 'success', label: t('saved') });

          return null;
        }}
        organisation={organisation}
        pageHost={PAGE_HOST}
      />
    </>
  );
}
