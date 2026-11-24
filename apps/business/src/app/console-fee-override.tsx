import { attempt, platformOrganizationPolicyControllerAddFeeOverride } from '@mela/api-client';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { CONSOLE_KEY } from '../features/console/console-queries';
import { organisationQuery } from '../features/console/directory-queries';
import { FeeOverrideForm } from '../features/console/fee-override-form';
import { useProblem } from '../shared/problem';
import { api } from '../shared/session';
import { SheetPage } from '../shared/sheet-page';

/** A fee agreed with one organisation (decision 1031): a page sheet, as it asks a good deal. */
export default function ConsoleFeeOverrideRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const detail = useQuery(organisationQuery(id));

  return (
    <SheetPage title="Add fee override">
      {detail.data && (
        <FeeOverrideForm
          currency={detail.data.organization.currency}
          onAdd={async (body) => {
            const result = await attempt(() =>
              platformOrganizationPolicyControllerAddFeeOverride({
                client: api,
                path: { id },
                body,
              }),
            );

            if (!result.ok) {
              return sayProblem(result);
            }

            await queryClient.invalidateQueries({ queryKey: CONSOLE_KEY });
            toast.show({ variant: 'success', label: 'Fee override added' });
            router.back();

            return null;
          }}
        />
      )}
    </SheetPage>
  );
}
