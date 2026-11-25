import type { Language, Place, PlanTask } from '@mela/contracts';
import { inNepaliDigits } from '@mela/i18n';
import { confirm } from '@mela/native/action-menu';
import { usePull } from '@mela/native/pull';
import { useToast } from '@mela/native/toast';
import { DetailSkeleton } from '@mela/native/ui/skeletons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useLocale, useTranslations } from 'use-intl';

import { OccasionScreen } from '../../../features/occasion/occasion-screen';
import { useOccasionWords } from '../../../features/occasion/occasion-words';
import type { FamilyProof } from '../../../shared/family/kept-proofs';
import {
  occasionKeys,
  occasionPlanQuery,
  occasionQuery,
  occasionVendorsQuery,
  removeTask,
  tickTask,
} from '../../../shared/family/occasions-api';
import { useHomeFunctions } from '../../../shared/family/use-occasions';
import { FamilyLoading, FamilyRefused } from '../../../shared/family/with-function';
import { Waiting } from '../../../shared/page-frame';
import { placeName } from '../../../shared/place-words';
import { placesQuery } from '../../../shared/places';

/** Where a function at home is, by name, once Nepal's places are read; null till then. */
function usePlaceLabel(place: Place | null): string | null {
  const t = useTranslations('occasion');
  const language: Language = useLocale() === 'ne' ? 'ne' : 'en';
  const places = useQuery({ ...placesQuery, enabled: place !== null });

  return place && places.data
    ? placeName(places.data, place, language, (ward) =>
        t('wardOf', { ward: language === 'ne' ? inNepaliDigits(ward) : String(ward) }),
      )
    : null;
}

/** Adding and changing a task open its sheet; removing one asks first, then takes it off. */
function usePlanActions(proof: FamilyProof, occasionId: string) {
  const t = useTranslations('occasion.task');
  const words = useOccasionWords();
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  return {
    onAdd: () => {
      router.push({ pathname: '/occasion/[id]/task', params: { id: occasionId } });
    },
    onChange: (task: PlanTask) => {
      router.push({ pathname: '/occasion/[id]/task', params: { id: occasionId, taskId: task.id } });
    },
    onRemove: (task: PlanTask) => {
      confirm({
        title: t('removeTitle', { task: words.task(task) }),
        message: t('removeBody'),
        yes: t('remove'),
        no: t('keep'),
        onYes: () => {
          void removeTask(proof, occasionId, task.id).then(async (result) => {
            await queryClient.invalidateQueries({
              queryKey: occasionKeys.plan(proof.phone, occasionId),
            });
            toast.show(
              result.ok
                ? { variant: 'success', label: t('removed') }
                : { variant: 'danger', label: t('failed') },
            );
          });
        },
      });
    },
  };
}

type OccasionPageProps = { proof: FamilyProof; occasionId: string };

type TickArgs = { task: PlanTask; isDone: boolean };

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
  const place = usePlaceLabel(occasion.data?.place ?? null);
  const tick = useMutation({
    mutationFn: ({ task, isDone }: TickArgs) => tickTask(proof, occasionId, task.id, isDone),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: occasionKeys.plan(proof.phone, occasionId) }),
    onError: () => {
      toast.show({ variant: 'danger', label: t('tickFailed') });
    },
  });
  const planActions = usePlanActions(proof, occasionId);
  const pull = usePull(() => Promise.all([occasion.refetch(), plan.refetch(), vendors.refetch()]));

  return (
    <FamilyLoading query={occasion} refusedTitle={t('notFound')}>
      {occasion.data && (
        <OccasionScreen
          isRefreshing={pull.isRefreshing}
          occasion={occasion.data}
          placeLabel={place}
          plan={plan.data ?? null}
          vendors={seesVendors ? (vendors.data ?? null) : null}
          onRefresh={pull.onRefresh}
          {...planActions}
          onTick={(task, isDone) => {
            tick.mutate({ task, isDone });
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
