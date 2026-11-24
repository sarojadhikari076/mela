import {
  attempt,
  familyControllerAddDelegate,
  familyControllerChangeDelegate,
  type Attempt,
} from '@mela/api-client';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { PersonForm } from '../../../features/family/person-form';
import { familyBookingQuery, familyHeaders, familyKeys } from '../../../shared/family/family-api';
import { FunctionSheet, type FunctionPageProps } from '../../../shared/family/with-function';
import { useProblemWords } from '../../../shared/problem-words';
import { api } from '../../../shared/session';

type PersonProps = FunctionPageProps & { delegateId?: string };

function Person({ proof, bookingId, delegateId }: PersonProps) {
  const t = useTranslations('family.delegates');
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const problemWords = useProblemWords();
  const booking = useQuery(familyBookingQuery(proof, bookingId));
  const delegate = booking.data?.delegates?.find(({ id }) => id === delegateId);
  const headers = familyHeaders(proof.token);

  if (delegateId !== undefined && delegate === undefined) {
    return null;
  }

  const done = async (result: Attempt<unknown>, said: string) => {
    if (!result.ok) {
      return problemWords(result);
    }

    await queryClient.invalidateQueries({ queryKey: familyKeys.booking(proof.phone, bookingId) });
    toast.show({ variant: 'success', label: said });
    router.back();

    return null;
  };

  return (
    <PersonForm
      delegate={delegate}
      onAdd={async (body) =>
        done(
          await attempt(() =>
            familyControllerAddDelegate({ client: api, path: { bookingId }, headers, body }),
          ),
          t('added', { name: body.name }),
        )
      }
      onChange={async (permissions) =>
        done(
          await attempt(() =>
            familyControllerChangeDelegate({
              client: api,
              path: { bookingId, delegateId: delegateId ?? '' },
              headers,
              body: { permissions },
            }),
          ),
          t('changed', { name: delegate?.name ?? '' }),
        )
      }
    />
  );
}

/** Adding someone the host trusts, or changing what they may do, as a fitted sheet (decision 924). */
export default function PersonRoute() {
  const t = useTranslations('family.delegates');
  const { delegateId } = useLocalSearchParams<{ delegateId?: string }>();

  return (
    <FunctionSheet title={delegateId === undefined ? t('addTitle') : t('changeTitle')}>
      {(args) => <Person {...args} delegateId={delegateId} />}
    </FunctionSheet>
  );
}
