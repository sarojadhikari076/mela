import { attempt, platformSaaitControllerAdd } from '@mela/api-client';
import { saaitDatesAddedSchema } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { CONSOLE_KEY } from '../features/console/console-queries';
import { SaaitForm } from '../features/console/saait-form';
import { useProblem } from '../shared/problem';
import { api } from '../shared/session';
import { FormSheet } from '../shared/sheet-page';

/** Saait dates added for one month (decision 1032), a sheet as tall as what it asks. */
export default function ConsoleSaaitAddRoute() {
  const { year } = useLocalSearchParams<{ year: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();

  return (
    <FormSheet title="Add saait dates">
      <SaaitForm
        onAdd={async (body) => {
          const result = await attempt(() => platformSaaitControllerAdd({ client: api, body }));

          if (!result.ok) {
            return sayProblem(result);
          }

          const { added } = saaitDatesAddedSchema.parse(result.data);

          await queryClient.invalidateQueries({ queryKey: CONSOLE_KEY });
          toast.show({ variant: 'success', label: `${String(added)} added` });
          router.back();

          return null;
        }}
        year={Number(year)}
      />
    </FormSheet>
  );
}
