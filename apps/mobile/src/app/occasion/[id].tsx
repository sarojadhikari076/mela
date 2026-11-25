import type { PlanTask } from '@mela/contracts';
import { usePull } from '@mela/native/pull';
import { useToast } from '@mela/native/toast';
import { DetailSkeleton } from '@mela/native/ui/skeletons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import { OccasionScreen } from '../../features/occasion/occasion-screen';
import type { FamilyProof } from '../../shared/family/kept-proofs';
import {
  occasionKeys,
  occasionPlanQuery,
  occasionQuery,
  occasionVendorsQuery,
  tickTask,
} from '../../shared/family/occasions-api';
import { useHomeFunctions } from '../../shared/family/use-occasions';
import { FamilyLoading, FamilyRefused } from '../../shared/family/with-function';
import { Waiting } from '../../shared/page-frame';

type OccasionPageProps = { proof: FamilyProof; occasionId: string };

function OccasionPage({ proof, occasionId }: OccasionPageProps) {
  const t = useTranslations('occasion');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const occasion = useQuery(occasionQuery(proof, occasionId));
  const plan = useQuery(occasionPlanQuery(proof, occasionId));
  const access = occasion.data?.access;
  const seesVendors =
    access !== undefined &&
    (access.role === 'HOST' ||
      access.permissions.includes('VENDORS') ||
      access.permissions.includes('MONEY'));
  const vendors = useQuery({ ...occasionVendorsQuery(proof, occasionId), enabled: seesVendors });
  const tick = useMutation({
    mutationFn: (task: PlanTask) => tickTask(proof, occasionId, task.id, task.doneAt === null),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: occasionKeys.plan(proof.phone, occasionId) }),
    onError: () => {
      toast.show({ variant: 'danger', label: t('tickFailed') });
    },
  });
  const pull = usePull(() => Promise.all([occasion.refetch(), plan.refetch(), vendors.refetch()]));

  return (
    <FamilyLoading query={occasion} refusedTitle={t('notFound')}>
      {occasion.data && (
        <OccasionScreen
          isRefreshing={pull.isRefreshing}
          occasion={occasion.data}
          plan={plan.data ?? null}
          vendors={seesVendors ? (vendors.data ?? null) : null}
          onRefresh={pull.onRefresh}
          onTick={(task) => {
            tick.mutate(task);
          }}
        />
      )}
    </FamilyLoading>
  );
}

/**
 * A function planned on Mela (K1.7's first step, decision 1114), opened from the Functions tab by
 * whichever number on this phone belongs to it. A palace booking's own function opens on the
 * family's page instead, which it is the same function as (decision 1112).
 */
export default function OccasionRoute() {
  const t = useTranslations('occasion');
  const { id } = useLocalSearchParams<{ id: string }>();
  const home = useHomeFunctions();
  const found = home.functions.find((each) => each.id === id);

  if (found) {
    return <OccasionPage occasionId={id} proof={found.proof} />;
  }

  return home.isReading ? (
    <Waiting>
      <DetailSkeleton />
    </Waiting>
  ) : (
    <FamilyRefused title={t('notFound')} />
  );
}
