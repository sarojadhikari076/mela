import { organizationPlanControllerDescribe } from '@mela/api-client';
import { organizationPlanSchema } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useTranslations } from 'use-intl';

import { PlanScreen } from '../features/organisation/plan-screen';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';

/** Settings › Organisation › Plan and limits (decision 1019): read, never changed, here. */
export default function OrganisationPlanRoute() {
  const pages = useTranslations('orgPages');
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const plan = useQuery({
    queryKey: ['plan', orgId] as const,
    queryFn: async () => {
      const reply = await organizationPlanControllerDescribe({
        client: api,
        path: { orgId },
        throwOnError: true,
      });

      return organizationPlanSchema.parse(reply.data);
    },
    enabled: organisation !== null,
  });

  if (organisation === null) {
    return null;
  }

  return (
    <>
      <Stack.Screen options={{ title: pages('plan') }} />
      <PlanScreen
        currency={organisation.currency}
        failed={plan.isError}
        onRetry={() => {
          void plan.refetch();
        }}
        plan={plan.data}
      />
    </>
  );
}
