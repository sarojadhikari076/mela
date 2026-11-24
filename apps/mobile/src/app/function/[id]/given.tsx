import { attempt, giftsControllerUngive } from '@mela/api-client';
import type { GivenGift } from '@mela/contracts';
import { confirm } from '@mela/native/action-menu';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { GivenScreen } from '../../../features/gifts/given-screen';
import { familyHeaders, familyKeys, giftLedgerQuery } from '../../../shared/family/family-api';
import {
  FamilyLoading,
  FamilyRefused,
  FunctionPage,
  type FunctionPageProps,
} from '../../../shared/family/with-function';
import { useProblemWords } from '../../../shared/problem-words';
import { api } from '../../../shared/session';

function Given({ proof, bookingId }: FunctionPageProps) {
  const t = useTranslations('gifts.given');
  const words = useTranslations('common');
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const problemWords = useProblemWords();
  const ledger = useQuery(giftLedgerQuery(proof, bookingId));

  const remove = (gift: GivenGift) => {
    confirm({
      title: t('removeAsk', { household: gift.household }),
      yes: t('removeYes'),
      no: words('cancel'),
      onYes: () => {
        void attempt(() =>
          giftsControllerUngive({
            client: api,
            path: { bookingId, givenId: gift.id },
            headers: familyHeaders(proof.token),
          }),
        ).then(async (result) => {
          if (result.ok) {
            await queryClient.invalidateQueries({
              queryKey: familyKeys.ledger(proof.phone, bookingId),
            });
          } else {
            toast.show({ variant: 'danger', label: problemWords(result) });
          }
        });
      },
    });
  };

  return (
    <FamilyLoading query={ledger}>
      {ledger.data?.given ? (
        <GivenScreen
          currency={ledger.data.currency}
          given={ledger.data.given}
          onAdd={() => {
            router.push({ pathname: '/function/[id]/give', params: { id: bookingId } });
          }}
          onOpen={remove}
        />
      ) : (
        <FamilyRefused title={t('hostOnly')} />
      )}
    </FamilyLoading>
  );
}

/** What the family gave at other households' functions: the host's own book (decision 956). */
export default function FunctionGivenRoute() {
  return <FunctionPage page={Given} />;
}
