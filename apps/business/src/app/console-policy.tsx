import { attempt, platformOrganizationPolicyControllerUpdatePolicy } from '@mela/api-client';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { CONSOLE_KEY } from '../features/console/console-queries';
import { organisationQuery, policyQuery } from '../features/console/directory-queries';
import type { PolicyField } from '../features/console/organisation-terms';
import { PolicyForm } from '../features/console/policy-form';
import { useProblem } from '../shared/problem';
import { api } from '../shared/session';
import { FormSheet, SheetWaiting } from '../shared/sheet-page';

/**
 * One part of an organisation's terms changed (decision 1031), a sheet as tall as what it asks:
 * the new value and why, which the platform log keeps.
 */
export default function ConsolePolicyRoute() {
  const { id, field } = useLocalSearchParams<{ id: string; field: PolicyField }>();
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const detail = useQuery(organisationQuery(id));
  const policy = useQuery(policyQuery(id));

  if (detail.data === undefined || policy.data === undefined) {
    return <SheetWaiting />;
  }

  const name = detail.data.organization.name;

  return (
    <FormSheet title={name}>
      <PolicyForm
        currency={detail.data.organization.currency}
        described={policy.data}
        field={field}
        onSave={async (body) => {
          const result = await attempt(() =>
            platformOrganizationPolicyControllerUpdatePolicy({ client: api, path: { id }, body }),
          );

          if (!result.ok) {
            return sayProblem(result);
          }

          await queryClient.invalidateQueries({ queryKey: CONSOLE_KEY });
          toast.show({ variant: 'success', label: `${name}’s terms are saved` });
          router.back();

          return null;
        }}
      />
    </FormSheet>
  );
}
