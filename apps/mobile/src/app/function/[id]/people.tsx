import { attempt, familyControllerRemoveDelegate } from '@mela/api-client';
import type { DelegateView } from '@mela/contracts';
import { confirm, showMenu } from '@mela/native/action-menu';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Share } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { PeopleScreen } from '../../../features/family/people-screen';
import { WEB_URL } from '../../../lib/config';
import { familyBookingQuery, familyHeaders, familyKeys } from '../../../shared/family/family-api';
import {
  FamilyLoading,
  FamilyRefused,
  FunctionPage,
  type FunctionPageProps,
} from '../../../shared/family/with-function';
import { useProblemWords } from '../../../shared/problem-words';
import { api } from '../../../shared/session';

function People({ proof, bookingId }: FunctionPageProps) {
  const t = useTranslations('family.delegates');
  const words = useTranslations('common');
  const language = useLocale() === 'ne' ? 'ne' : 'en';
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const problemWords = useProblemWords();
  const booking = useQuery(familyBookingQuery(proof, bookingId));
  const { data } = booking;

  const remove = async (delegate: DelegateView) => {
    const result = await attempt(() =>
      familyControllerRemoveDelegate({
        client: api,
        path: { bookingId, delegateId: delegate.id },
        headers: familyHeaders(proof.token),
      }),
    );

    if (result.ok) {
      toast.show({ variant: 'success', label: t('removed', { name: delegate.name }) });
      await queryClient.invalidateQueries({ queryKey: familyKeys.booking(proof.phone, bookingId) });
    } else {
      toast.show({ variant: 'danger', label: problemWords(result) });
    }
  };

  const open = (delegate: DelegateView) => {
    showMenu({
      title: delegate.name,
      cancel: words('cancel'),
      actions: [
        {
          label: t('changeMay'),
          onPress: () => {
            router.push({
              pathname: '/function/[id]/person',
              params: { id: bookingId, delegateId: delegate.id },
            });
          },
        },
        {
          label: t('removeShort'),
          isDestructive: true,
          onPress: () => {
            confirm({
              title: t('removeAsk', { name: delegate.name }),
              message: t('removeBody'),
              yes: t('removeYes'),
              no: words('cancel'),
              onYes: () => void remove(delegate),
            });
          },
        },
      ],
    });
  };

  return (
    <FamilyLoading query={booking}>
      {data && data.delegates !== null ? (
        <PeopleScreen
          booking={{ ...data, delegates: data.delegates }}
          onAdd={() => {
            router.push({ pathname: '/function/[id]/person', params: { id: bookingId } });
          }}
          onOpen={open}
          onShare={() => {
            void Share.share({
              message: t('shareText', {
                family: data.familyName,
                venue: data.venueName,
                link: `${WEB_URL}/${language}/f/${bookingId}`,
              }),
            });
          }}
        />
      ) : (
        <FamilyRefused title={t('hostOnly')} />
      )}
    </FamilyLoading>
  );
}

/** The people the host trusts with the family's page: the host's alone (decision 924). */
export default function FunctionPeopleRoute() {
  return <FunctionPage page={People} />;
}
